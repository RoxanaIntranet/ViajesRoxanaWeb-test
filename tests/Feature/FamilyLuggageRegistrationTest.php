<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\{Grupo, Inscripcion, Paquete, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FamilyLuggageRegistrationTest extends TestCase
{
    use RefreshDatabase;

    private function bag(int $type): array
    {
        return [
            'tip_maleta' => $type,
            'caracteristicas' => 'Maleta azul con cinta roja y cinco polos.',
            'estado_maleta' => 'sin_danos',
            'images' => UploadedFile::fake()->image('maleta.jpg'),
            'tiene_comprobante' => 'no',
        ];
    }

    public function test_summary_confirmation_is_saved_and_cannot_be_changed_by_another_parent(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $bag = Equipaje::factory()->for($child)->create();
        $this->actingAs($parent)->post(route('equipaje.confirmar', $bag))->assertRedirect();
        $this->assertNotNull($bag->fresh()->resumen_confirmado_at);

        $other = User::factory()->create(['rol' => 1]);
        $this->actingAs($other)->post(route('equipaje.confirmar', $bag))->assertForbidden();
    }

    public function test_individual_pdf_requires_summary_confirmation(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $bag = Equipaje::factory()->for($child)->create();
        $this->actingAs($parent)->get(route('equipaje.export-pdf', [
            'hijo' => $child->id, 'equipaje_id' => $bag->id,
        ]))->assertForbidden();
        $bag->update(['resumen_confirmado_at' => now()]);
        $this->actingAs($parent)->get(route('equipaje.export-pdf', [
            'hijo' => $child->id, 'equipaje_id' => $bag->id,
        ]))->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    public function test_parent_can_register_carry_on_and_hold_luggage_together(): void
    {
        Storage::fake('public');
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $hold = $this->bag(Equipaje::TIPO_BODEGA);
        $hold['tiene_comprobante'] = 'si';
        $hold['comprobante'] = UploadedFile::fake()->image('boleta.jpg');

        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id, 'conformidad' => true,
            'maletas' => [$this->bag(Equipaje::TIPO_CABINA), $hold],
        ])->assertSessionHasNoErrors()->assertRedirect();

        $this->assertSame(2, $child->equipajes()->count());
        $saved = $child->equipajes()->where('tip_maleta', Equipaje::TIPO_BODEGA)->firstOrFail();
        $this->assertTrue($saved->tiene_comprobante);
        $this->assertNotNull($saved->conformidad_at);
        $this->assertFileExists(public_path($saved->images));
        $this->assertFileExists(public_path($saved->comprobante));
        @unlink(public_path($saved->images));
        @unlink(public_path($saved->comprobante));
    }

    public function test_incomplete_second_bag_prevents_saving_both(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $hold = $this->bag(Equipaje::TIPO_BODEGA);
        $hold['tiene_comprobante'] = 'si';
        unset($hold['images']);

        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id, 'conformidad' => true,
            'maletas' => [$this->bag(Equipaje::TIPO_CABINA), $hold],
        ])->assertSessionHasErrors(['maletas.1.images', 'maletas.1.comprobante']);
        $this->assertSame(0, $child->equipajes()->count());
    }

    public function test_existing_type_rolls_back_other_bag_in_the_same_submission(): void
    {
        Storage::fake('public');
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        Equipaje::factory()->for($child)->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);

        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id, 'conformidad' => true,
            'maletas' => [$this->bag(Equipaje::TIPO_CABINA), $this->bag(Equipaje::TIPO_BODEGA)],
        ])->assertSessionHasErrors('maletas.1.tip_maleta');
        $this->assertSame(1, $child->equipajes()->count());
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_confirmation_is_required(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id, 'conformidad' => false,
            'maletas' => [$this->bag(Equipaje::TIPO_CABINA)],
        ])->assertSessionHasErrors('conformidad');
        $this->assertSame(0, $child->equipajes()->count());
    }

    public function test_luggage_tracking_pdf_is_available_only_to_authorized_parent(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'paquete_id' => $package->id, 'grupo_id' => $group->id]);
        Equipaje::factory()->for($child)->create(['tip_maleta' => Equipaje::TIPO_CABINA]);
        Equipaje::factory()->for($child)->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);
        $url = route('equipaje.seguimiento-pdf', ['hijo' => $child->id]);
        $this->actingAs($parent)->get($url)->assertOk()->assertHeader('content-type', 'application/pdf');
        $other = User::factory()->create(['rol' => 1]);
        $this->actingAs($other)->get($url)->assertNotFound();
    }

    public function test_luggage_tracking_pdf_waits_until_the_first_trip_day_has_finished(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        Equipaje::factory()->for($child)->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => today(), 'fecha_fin' => today()->addDays(2)]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'paquete_id' => $package->id, 'grupo_id' => $group->id]);
        $url = route('equipaje.seguimiento-pdf', ['hijo' => $child->id]);
        $this->actingAs($parent)->get($url)->assertForbidden();
        $this->travel(1)->day();
        $this->get($url)->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    public function test_combined_pdf_requires_both_bags_to_be_confirmed(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        Equipaje::factory()->for($child)->create([
            'tip_maleta' => Equipaje::TIPO_CABINA, 'resumen_confirmado_at' => now(),
        ]);
        $hold = Equipaje::factory()->for($child)->create([
            'tip_maleta' => Equipaje::TIPO_BODEGA, 'resumen_confirmado_at' => null,
        ]);
        $url = route('equipaje.export-pdf', ['hijo' => $child->id, 'resumen' => 1]);
        $this->actingAs($parent)->get($url)->assertForbidden();
        $hold->update(['resumen_confirmado_at' => now()]);
        $this->get($url)->assertOk()->assertHeader('content-type', 'application/pdf');
    }
}
