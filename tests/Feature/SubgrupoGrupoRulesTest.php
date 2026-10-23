<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SubgrupoGrupoRulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_no_permite_capacidad_de_subgrupo_mayor_a_la_del_grupo(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo(capacidad: 8);

        $this->actingAs($admin)
            ->from(route('grupos.show', $grupo))
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 12))
            ->assertSessionHasErrors('capacidad_maxima');

        $this->assertDatabaseCount('subgrupos', 0);
    }

    public function test_guarda_el_enlace_de_mapa_del_subgrupo(): void
    {
        $grupo = $this->grupo(capacidad: 20);
        $enlace = 'https://gps.viajesroxana.com/ui/sharing/e16da3536884e3347bd336c97713a421';

        $this->actingAs($this->admin())
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 10) + ['url_mapa' => $enlace])
            ->assertRedirect();

        $this->assertDatabaseHas('subgrupos', [
            'grupo_id' => $grupo->id,
            'url_mapa' => $enlace,
        ]);
    }

    public function test_la_suma_de_subgrupos_no_puede_superar_la_capacidad_del_grupo(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo(capacidad: 30);

        $this->actingAs($admin)
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 20, nombre: 'Subgrupo A'))
            ->assertSessionDoesntHaveErrors();

        $this->actingAs($admin)
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 11, nombre: 'Subgrupo B'))
            ->assertSessionHasErrors('capacidad_maxima');

        $this->actingAs($admin)
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 10, nombre: 'Subgrupo B'))
            ->assertSessionDoesntHaveErrors();

        $this->assertSame(30, Subgrupo::where('grupo_id', $grupo->id)->sum('capacidad_maxima'));
    }

    public function test_al_editar_no_puede_aumentar_si_la_suma_ya_completa_el_grupo(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo(capacidad: 30);
        $primero = $this->subgrupo($grupo, 'A', 20);
        $segundo = $this->subgrupo($grupo, 'B', 10);

        $this->actingAs($admin)
            ->put(route('subgrupos.update', $segundo), $this->payload($grupo, capacidadMaxima: 11, nombre: 'B'))
            ->assertSessionHasErrors('capacidad_maxima');

        $this->actingAs($admin)
            ->put(route('subgrupos.update', $primero), $this->payload($grupo, capacidadMaxima: 18, nombre: 'A'))
            ->assertSessionDoesntHaveErrors();

        $this->assertSame(18, $primero->fresh()->capacidad_maxima);
        $this->assertSame(10, $segundo->fresh()->capacidad_maxima);
    }

    public function test_permite_capacidad_de_subgrupo_igual_a_la_del_grupo(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo(capacidad: 8);

        $this->actingAs($admin)
            ->post(route('subgrupos.store'), $this->payload($grupo, capacidadMaxima: 8, returnToGrupo: true))
            ->assertRedirect(route('grupos.show', $grupo));

        $this->assertDatabaseHas('subgrupos', [
            'grupo_id' => $grupo->id,
            'capacidad_maxima' => 8,
        ]);
    }

    public function test_detalle_desde_el_grupo_indica_origen_para_volver(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo(capacidad: 10);
        $subgrupo = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => 'Operativo',
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => 5,
            'activo' => true,
        ]);

        $this->actingAs($admin)
            ->get(route('subgrupos.show', ['subgrupo' => $subgrupo, 'from' => 'grupo']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Subgrupos/Show')
                ->where('from', 'grupo')
            );
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    private function grupo(int $capacidad): Grupo
    {
        $paquete = Paquete::create([
            'nombre' => 'Paquete escolar',
            'destino' => 'Cusco',
            'descripcion' => null,
            'activo' => true,
        ]);

        return Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo escolar',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => $capacidad,
            'activo' => true,
        ]);
    }

    private function subgrupo(Grupo $grupo, string $nombre, int $capacidad): Subgrupo
    {
        return Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => $nombre,
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => $capacidad,
            'activo' => true,
        ]);
    }

    private function payload(Grupo $grupo, int $capacidadMaxima, bool $returnToGrupo = false, string $nombre = 'Subgrupo A'): array
    {
        return [
            'grupo_id' => $grupo->id,
            'nombre' => $nombre,
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Ana Pérez',
            'celular_encargado_principal' => '999888777',
            'capacidad_maxima' => $capacidadMaxima,
            'activo' => true,
            'return_to_grupo' => $returnToGrupo,
        ];
    }
}
