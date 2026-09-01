<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NutricionFicha;
use App\Models\Paquete;
use App\Models\SaludFicha;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GrupoVerFichasTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_puede_alternar_ver_fichas_del_grupo(): void
    {
        $admin = $this->admin();
        $grupo = $this->grupo();

        $this->assertTrue($grupo->ver_fichas);

        $this->actingAs($admin)
            ->from(route('grupos.index'))
            ->patch(route('grupos.toggle-ver-fichas', $grupo))
            ->assertRedirect(route('grupos.index'));

        $this->assertFalse($grupo->fresh()->ver_fichas);
    }

    public function test_perfil_oculta_fichas_si_el_grupo_las_tiene_desactivadas(): void
    {
        [$padre, $hijo, $grupo] = $this->padreConHijoInscrito();
        $grupo->update(['ver_fichas' => false]);

        $this->actingAs($padre)
            ->get(route('perfil.hijo', $hijo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PerfilHijo')
                ->where('hijo.ver_fichas', false)
            );
    }

    public function test_perfil_muestra_fichas_si_el_grupo_las_tiene_activadas(): void
    {
        [$padre, $hijo] = $this->padreConHijoInscrito();

        $this->actingAs($padre)
            ->get(route('perfil.hijo', $hijo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PerfilHijo')
                ->where('hijo.ver_fichas', true)
            );
    }

    public function test_no_permite_guardar_ficha_salud_si_el_grupo_tiene_fichas_desactivadas(): void
    {
        [$padre, $hijo, $grupo] = $this->padreConHijoInscrito();
        $grupo->update(['ver_fichas' => false]);

        $this->actingAs($padre)
            ->post(route('salud.ficha.store', $hijo), [
                'grupo_sanguineo' => 'O',
                'factor_rh' => '+',
                'recibe_tratamientos' => 'No',
                'tiene_seguro_particular' => 'No',
                'informacion_adicional' => '',
            ])
            ->assertForbidden();
    }

    public function test_no_permite_eliminar_fichas_si_el_grupo_las_tiene_desactivadas(): void
    {
        [$padre, $hijo, $grupo] = $this->padreConHijoInscrito();
        SaludFicha::create(['hijo_id' => $hijo->id, 'grupo_sanguineo' => 'O', 'factor_rh' => '+']);
        NutricionFicha::create(['hijo_id' => $hijo->id, 'especificar_dieta' => 'Sin gluten']);
        $grupo->update(['ver_fichas' => false]);

        $this->actingAs($padre)
            ->delete(route('salud.ficha.destroy', $hijo))
            ->assertForbidden();

        $this->actingAs($padre)
            ->delete(route('nutricion.ficha.destroy', $hijo))
            ->assertForbidden();

        $this->assertDatabaseHas('salud_fichas', ['hijo_id' => $hijo->id]);
        $this->assertDatabaseHas('nutricion_fichas', ['hijo_id' => $hijo->id]);
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    /**
     * @return array{0: User, 1: Hijo, 2: Grupo}
     */
    private function padreConHijoInscrito(): array
    {
        $padre = User::factory()->create(['rol' => 1, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre)->create();
        $grupo = $this->grupo();

        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $grupo->paquete_id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $padre->id,
        ]);

        return [$padre, $hijo, $grupo];
    }

    private function grupo(): Grupo
    {
        $paquete = Paquete::create([
            'nombre' => 'Paquete escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        return Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo escolar',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => 20,
            'activo' => true,
            'ver_fichas' => true,
        ]);
    }
}
