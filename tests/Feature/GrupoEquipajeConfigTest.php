<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GrupoEquipajeConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_registers_only_the_weights_configured_on_the_group(): void
    {
        Storage::fake('public');
        [$parent, $child, $group] = $this->familiaEnGrupo(6, null);

        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id,
            'conformidad' => true,
            'maletas' => [$this->bag(Equipaje::TIPO_BODEGA)],
        ])->assertSessionHasErrors('maletas.0.tip_maleta');

        $this->actingAs($parent)->post(route('equipaje.store'), [
            'hijo_id' => $child->id,
            'conformidad' => true,
            'maletas' => [$this->bag(Equipaje::TIPO_CABINA)],
        ])->assertSessionHasNoErrors()->assertRedirect();

        $saved = $child->equipajes()->firstOrFail();
        $this->assertSame(Equipaje::TIPO_CABINA, (int) $saved->tip_maleta);
        $this->assertSame(6, (int) $saved->peso_kg);

        $group->update(['kg_cabina' => 10]);
        $this->assertSame(6, (int) $saved->fresh()->peso_kg);
    }

    public function test_group_form_stores_weights_and_blocks_removing_a_used_role(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'rol' => User::ROL_ADMIN, 'estado' => true]);
        [$parent, $child, $group] = $this->familiaEnGrupo(8, 23);
        Equipaje::factory()->for($child)->create([
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'peso_kg' => 23,
        ]);

        $this->actingAs($admin)
            ->put(route('grupos.update', $group), $this->grupoPayload($group, [
                'kg_cabina' => 10,
                'kg_bodega' => 23,
            ]))
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('grupos.index'));

        $this->assertSame(10, (int) $group->fresh()->kg_cabina);
        $this->assertSame(23, (int) $child->equipajes()->first()->peso_kg);

        $this->actingAs($admin)
            ->from(route('grupos.edit', $group))
            ->put(route('grupos.update', $group), $this->grupoPayload($group->fresh(), [
                'kg_cabina' => 10,
                'kg_bodega' => null,
            ]))
            ->assertSessionHasErrors('kg_bodega');

        $this->assertSame(23, (int) $group->fresh()->kg_bodega);
    }

    public function test_full_day_group_does_not_keep_luggage_weights(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'rol' => User::ROL_ADMIN, 'estado' => true]);
        $paquete = Paquete::create(['nombre' => 'Paquete', 'destino' => 'Lima', 'activo' => true]);

        $this->actingAs($admin)
            ->post(route('grupos.store'), $this->grupoPayloadSinGrupo($paquete, [
                'tipo_viaje' => Grupo::TIPO_VIAJE_FULL_DAY,
                'kg_cabina' => 8,
                'kg_bodega' => 23,
            ]))
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('grupos.index'));

        $grupo = Grupo::query()->firstOrFail();
        $this->assertNull($grupo->kg_cabina);
        $this->assertNull($grupo->kg_bodega);
    }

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

    /**
     * @return array{0: User, 1: Hijo, 2: Grupo}
     */
    private function familiaEnGrupo(?int $kgCabina, ?int $kgBodega): array
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $paquete = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo',
            'activo' => true,
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(4)->toDateString(),
            'capacidad' => 20,
            'tipo_viaje' => Grupo::TIPO_VIAJE_PROMOCION,
            'kg_cabina' => $kgCabina,
            'kg_bodega' => $kgBodega,
        ]);
        Inscripcion::create([
            'hijo_id' => $child->id,
            'usuario_id' => $parent->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $group->id,
        ]);

        return [$parent, $child, $group];
    }

    private function grupoPayload(Grupo $group, array $overrides = []): array
    {
        return $this->grupoPayloadSinGrupo($group->paquete, array_merge([
            'nombre' => $group->nombre,
            'fecha_inicio' => $group->fecha_inicio->toDateString(),
            'fecha_fin' => $group->fecha_fin->toDateString(),
            'capacidad' => $group->capacidad,
            'tipo_viaje' => $group->tipo_viaje,
            'kg_cabina' => $group->kg_cabina,
            'kg_bodega' => $group->kg_bodega,
        ], $overrides));
    }

    private function grupoPayloadSinGrupo(Paquete $paquete, array $overrides = []): array
    {
        return array_merge([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo escolar',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(4)->toDateString(),
            'capacidad' => 20,
            'activo' => true,
            'ver_fichas' => true,
            'tipo_viaje' => Grupo::TIPO_VIAJE_PROMOCION,
            'kg_cabina' => 8,
            'kg_bodega' => 23,
        ], $overrides);
    }
}
