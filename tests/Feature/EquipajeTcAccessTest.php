<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class EquipajeTcAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_existing_luggage_type_cannot_be_registered_again(): void
    {
        [$tc, $hijo] = $this->tcWithEnrolledStudent();
        Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);

        $this->actingAs($tc)->post(route('equipaje.store'), [
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'images' => UploadedFile::fake()->image('frente.jpg'),
            'images1' => UploadedFile::fake()->image('lado.jpg'),
            'images2' => UploadedFile::fake()->image('cierre.jpg'),
        ])->assertSessionHasErrors('tip_maleta');

        $this->assertSame(1, $hijo->equipajes()->count());
    }

    public function test_receipt_is_saved_and_preserved_when_editing_without_a_new_photo(): void
    {
        [$tc, $hijo] = $this->tcWithEnrolledStudent();
        $equipaje = Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_CABINA]);

        $this->actingAs($tc)->put(route('equipaje.update', $equipaje), [
            'tip_maleta' => Equipaje::TIPO_CABINA,
            'tiene_comprobante' => 'si',
            'comprobante' => UploadedFile::fake()->image('boleta.jpg'),
        ])->assertSessionHasNoErrors();

        $path = $equipaje->fresh()->comprobante;
        $this->assertNotEmpty($path);
        $this->assertTrue($equipaje->fresh()->tiene_comprobante);

        $this->actingAs($tc)->put(route('equipaje.update', $equipaje), [
            'tip_maleta' => Equipaje::TIPO_CABINA,
            'tiene_comprobante' => 'si',
        ])->assertSessionHasNoErrors();
        $this->assertSame($path, $equipaje->fresh()->comprobante);
    }

    public function test_tc_can_view_luggage_of_student_in_assigned_subgrupo(): void
    {
        [$tc, $hijo] = $this->tcWithEnrolledStudent();
        Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_CABINA]);

        $this->actingAs($tc)
            ->get(route('equipaje.index', ['hijo' => $hijo->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Equipaje/Index')
                ->where('isTc', true)
                ->where('selectedHijo.id', $hijo->id)
                ->has('hijos', 1)
            );
    }

    public function test_tc_cannot_view_luggage_of_student_outside_assigned_subgrupo(): void
    {
        [$tc] = $this->tcWithEnrolledStudent();
        $otroHijo = Hijo::factory()->create();

        $this->actingAs($tc)
            ->get(route('equipaje.index', ['hijo' => $otroHijo->id]))
            ->assertNotFound();
    }

    public function test_tc_can_create_luggage_for_assigned_student(): void
    {
        [$tc, $hijo, $subgrupo] = $this->tcWithEnrolledStudent();

        $this->actingAs($tc)
            ->post(route('equipaje.store', [
                'hijo' => $hijo->id,
                'subgrupo' => $subgrupo->id,
            ]), [
                'tip_maleta' => Equipaje::TIPO_BODEGA,
                'color' => 'Rojo',
                'marca' => 'Samsonite',
                'lugar_regis' => 'aeropuerto',
                'images' => UploadedFile::fake()->image('frontal.jpg'),
                'images1' => UploadedFile::fake()->image('lateral.jpg'),
                'images2' => UploadedFile::fake()->image('cierre.jpg'),
            ])
            ->assertRedirect(route('equipaje.index', [
                'hijo' => $hijo->id,
                'subgrupo' => $subgrupo->id,
            ]));

        $this->assertDatabaseHas('equipajes', [
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'color' => 'Rojo',
            'marca' => 'Samsonite',
        ]);
    }

    public function test_tc_can_update_luggage_of_assigned_student(): void
    {
        [$tc, $hijo] = $this->tcWithEnrolledStudent();
        $equipaje = Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_CABINA,
            'color' => 'Azul',
        ]);

        $this->actingAs($tc)
            ->put(route('equipaje.update', $equipaje), [
                'tip_maleta' => Equipaje::TIPO_BODEGA,
                'color' => 'Verde',
                'marca' => 'American',
                'lugar_regis' => 'colegio',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('equipajes', [
            'id' => $equipaje->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'color' => 'Verde',
            'marca' => 'American',
        ]);
    }

    public function test_tc_can_delete_luggage_of_assigned_student(): void
    {
        [$tc, $hijo] = $this->tcWithEnrolledStudent();
        $equipaje = Equipaje::factory()->for($hijo)->create();

        $this->actingAs($tc)
            ->delete(route('equipaje.destroy', $equipaje))
            ->assertRedirect();

        $this->assertDatabaseMissing('equipajes', [
            'id' => $equipaje->id,
        ]);
    }

    public function test_parent_can_still_manage_own_child_luggage(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();

        $this->actingAs($padre)
            ->post(route('equipaje.store'), [
                'hijo_id' => $hijo->id,
                'tip_maleta' => Equipaje::TIPO_CABINA,
                'color' => 'Negro',
                'caracteristicas' => 'Tres polos y una casaca. Maleta negra con cinta roja en el asa.',
                'estado_maleta' => 'sin_danos',
                'conformidad' => true,
                'images' => UploadedFile::fake()->image('frontal.jpg'),
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('equipajes', [
            'hijo_id' => $hijo->id,
            'color' => 'Negro',
            'images1' => null,
            'images2' => null,
        ]);
    }

    public function test_parent_registration_links_the_only_pending_luggage_tag(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($padre)->post(route('equipaje.store'), $this->maletaPayload($hijo->id));

        $this->assertSame(
            Equipaje::query()->where('hijo_id', $hijo->id)->value('id'),
            $pulsera->fresh()->equipaje_id
        );
    }

    public function test_parent_must_describe_the_luggage_to_avoid_confusion(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();

        $this->actingAs($padre)
            ->post(route('equipaje.store'), [
                'hijo_id' => $hijo->id,
                'tip_maleta' => Equipaje::TIPO_BODEGA,
                'images' => UploadedFile::fake()->image('maleta.jpg'),
            ])
            ->assertSessionHasErrors('caracteristicas');

        $this->assertDatabaseCount('equipajes', 0);
    }

    public function test_parent_registration_links_hold_luggage_even_when_carry_on_is_unlinked(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();
        Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_CABINA]);
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($padre)->post(route('equipaje.store'), $this->maletaPayload($hijo->id, Equipaje::TIPO_BODEGA));

        $this->assertSame(
            Equipaje::query()
                ->where('hijo_id', $hijo->id)
                ->where('tip_maleta', Equipaje::TIPO_BODEGA)
                ->value('id'),
            $pulsera->fresh()->equipaje_id
        );
        $this->assertSame(2, Equipaje::query()->where('hijo_id', $hijo->id)->count());
    }

    public function test_parent_registration_does_not_guess_when_two_tags_are_pending(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();
        $etiquetas = PulseraNfc::factory()->count(2)->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($padre)->post(route('equipaje.store'), $this->maletaPayload($hijo->id));

        $etiquetas->each(fn (PulseraNfc $pulsera) => $this->assertNull($pulsera->fresh()->equipaje_id));
    }

    private function maletaPayload(int $hijoId, int $tipo = Equipaje::TIPO_BODEGA): array
    {
        return [
            'hijo_id' => $hijoId,
            'tip_maleta' => $tipo,
            'color' => 'Negro',
            'caracteristicas' => 'Tres polos y una casaca. Maleta negra con cinta roja en el asa.',
            'estado_maleta' => 'sin_danos',
            'conformidad' => true,
            'images' => UploadedFile::fake()->image('frontal.jpg'),
            'images1' => UploadedFile::fake()->image('lateral.jpg'),
            'images2' => UploadedFile::fake()->image('cierre.jpg'),
        ];
    }

    /**
     * @return array{0: User, 1: Hijo, 2: Subgrupo}
     */
    private function tcWithEnrolledStudent(): array
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();
        $tc = User::factory()->create([
            'is_admin' => false,
            'rol' => 3,
        ]);

        $paquete = Paquete::create([
            'nombre' => 'Viaje Cusco',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo A',
            'fecha_inicio' => now()->subDay()->toDateString(),
            'fecha_fin' => now()->addDay()->toDateString(),
            'activo' => true,
        ]);

        $subgrupo = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'tc_id' => $tc->id,
            'nombre' => 'Subgrupo 1',
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Carlos',
            'celular_encargado_principal' => '900000000',
            'activo' => true,
        ]);

        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        return [$tc, $hijo, $subgrupo];
    }
}
