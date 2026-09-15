<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InscripcionSubgrupoFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_inscripcion_se_crea_sin_subgrupo_y_respeta_capacidad_del_grupo(): void
    {
        $admin = $this->admin();
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $paquete = $this->paquete();
        $grupo = $this->grupo($paquete, capacidad: 1);
        $primerHijo = Hijo::factory()->for($padre, 'user')->create();
        $segundoHijo = Hijo::factory()->for($padre, 'user')->create();

        $this->actingAs($admin)
            ->post(route('inscripciones.store'), [
                'hijo_id' => $primerHijo->id,
                'paquete_id' => $paquete->id,
                'grupo_id' => $grupo->id,
                'usuario_id' => $padre->id,
            ])
            ->assertRedirect(route('inscripciones.index'));

        $this->assertDatabaseHas('inscripciones', [
            'hijo_id' => $primerHijo->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => null,
        ]);

        $this->actingAs($admin)
            ->post(route('inscripciones.store'), [
                'hijo_id' => $segundoHijo->id,
                'paquete_id' => $paquete->id,
                'grupo_id' => $grupo->id,
                'usuario_id' => $padre->id,
            ])
            ->assertSessionHasErrors('grupo_id');

        $this->assertSame(1, Inscripcion::where('grupo_id', $grupo->id)->count());
    }

    public function test_subgrupo_se_asigna_reasigna_y_retira_sin_eliminar_inscripcion(): void
    {
        $admin = $this->admin();
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $paquete = $this->paquete();
        $grupo = $this->grupo($paquete);
        $primero = $this->subgrupo($grupo, 'Subgrupo 1');
        $segundo = $this->subgrupo($grupo, 'Subgrupo 2');
        $inscripcion = $this->inscripcion($padre, $paquete, $grupo);

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), ['subgrupo_id' => $primero->id])
            ->assertSessionDoesntHaveErrors();
        $this->assertSame($primero->id, $inscripcion->fresh()->subgrupo_id);

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), ['subgrupo_id' => $segundo->id])
            ->assertSessionDoesntHaveErrors();
        $this->assertSame($segundo->id, $inscripcion->fresh()->subgrupo_id);

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), ['subgrupo_id' => null])
            ->assertSessionDoesntHaveErrors();

        $this->assertNull($inscripcion->fresh()->subgrupo_id);
        $this->assertDatabaseHas('inscripciones', ['id' => $inscripcion->id]);
    }

    public function test_rechaza_subgrupo_de_otro_grupo_y_subgrupo_sin_cupo(): void
    {
        $admin = $this->admin();
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $paquete = $this->paquete();
        $grupo = $this->grupo($paquete);
        $otroGrupo = $this->grupo($paquete, nombre: 'Otro grupo');
        $subgrupoAjeno = $this->subgrupo($otroGrupo, 'Ajeno');
        $subgrupoLleno = $this->subgrupo($grupo, 'Lleno', capacidad: 1);
        $inscripcion = $this->inscripcion($padre, $paquete, $grupo);
        $ocupante = $this->inscripcion($padre, $paquete, $grupo, $subgrupoLleno);

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), ['subgrupo_id' => $subgrupoAjeno->id])
            ->assertSessionHasErrors('subgrupo_id');

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), ['subgrupo_id' => $subgrupoLleno->id])
            ->assertSessionHasErrors('subgrupo_id');

        $this->assertNull($inscripcion->fresh()->subgrupo_id);
        $this->assertSame($subgrupoLleno->id, $ocupante->fresh()->subgrupo_id);
    }

    public function test_asignacion_en_bloque_ignora_ids_repetidos_del_mismo_subgrupo(): void
    {
        $admin = $this->admin();
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $paquete = $this->paquete();
        $grupo = $this->grupo($paquete);
        $subgrupo = $this->subgrupo($grupo, 'Operativo', capacidad: 2);
        $primera = $this->inscripcion($padre, $paquete, $grupo);
        $segunda = $this->inscripcion($padre, $paquete, $grupo);

        $this->actingAs($admin)
            ->post(route('subgrupos.assign-inscripciones', $subgrupo), [
                'inscripcion_ids' => [$primera->id],
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertSame($subgrupo->id, $primera->fresh()->subgrupo_id);

        // Simula un modal que reenvía una selección anterior junto con una nueva.
        $this->actingAs($admin)
            ->post(route('subgrupos.assign-inscripciones', $subgrupo), [
                'inscripcion_ids' => [$primera->id, $segunda->id],
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertSame($subgrupo->id, $segunda->fresh()->subgrupo_id);
    }

    public function test_asignacion_en_bloque_rechaza_ids_de_otro_subgrupo(): void
    {
        $admin = $this->admin();
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $paquete = $this->paquete();
        $grupo = $this->grupo($paquete);
        $destino = $this->subgrupo($grupo, 'Destino');
        $otroSubgrupo = $this->subgrupo($grupo, 'Otro');
        $yaAsignada = $this->inscripcion($padre, $paquete, $grupo, $otroSubgrupo);
        $pendiente = $this->inscripcion($padre, $paquete, $grupo);

        $this->actingAs($admin)
            ->post(route('subgrupos.assign-inscripciones', $destino), [
                'inscripcion_ids' => [$yaAsignada->id, $pendiente->id],
            ])
            ->assertSessionHasErrors('inscripcion_ids');

        $this->assertSame($otroSubgrupo->id, $yaAsignada->fresh()->subgrupo_id);
        $this->assertNull($pendiente->fresh()->subgrupo_id);
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    private function paquete(): Paquete
    {
        return Paquete::create([
            'nombre' => 'Paquete escolar',
            'destino' => 'Cusco',
            'descripcion' => null,
            'activo' => true,
        ]);
    }

    private function grupo(Paquete $paquete, int $capacidad = 10, string $nombre = 'Grupo escolar'): Grupo
    {
        return Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => $nombre,
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => $capacidad,
            'activo' => true,
        ]);
    }

    private function subgrupo(Grupo $grupo, string $nombre, int $capacidad = 10): Subgrupo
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

    private function inscripcion(
        User $padre,
        Paquete $paquete,
        Grupo $grupo,
        ?Subgrupo $subgrupo = null
    ): Inscripcion {
        $hijo = Hijo::factory()->for($padre, 'user')->create();

        return Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo?->id,
            'usuario_id' => $padre->id,
        ]);
    }
}
