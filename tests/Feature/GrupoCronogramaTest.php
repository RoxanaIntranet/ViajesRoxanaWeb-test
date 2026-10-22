<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\GrupoCronograma;
use App\Models\GrupoItinerario;
use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GrupoCronogramaTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_day_no_separa_el_cronograma_por_dias(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)
            ->get(route('grupos.cronograma.index', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grupos/Cronograma')
                ->where('esUnSoloDia', true)
                ->has('dias', 1)
                ->where('dias.0.fecha', $fecha)
            );
    }

    public function test_viaje_de_varios_dias_genera_un_acordeon_por_fecha_del_grupo(): void
    {
        $admin = $this->admin();
        $inicio = now()->addWeek()->startOfDay();
        $grupo = $this->grupo($inicio->toDateString(), $inicio->copy()->addDays(2)->toDateString());

        $this->actingAs($admin)
            ->get(route('grupos.cronograma.index', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grupos/Cronograma')
                ->where('esUnSoloDia', false)
                ->has('dias', 3)
                ->where('dias.0.numero', 1)
                ->where('dias.2.numero', 3)
                ->where('dias.2.fecha', $inicio->copy()->addDays(2)->toDateString())
            );
    }

    public function test_admin_puede_crear_editar_y_eliminar_avisos_ordenados_por_hora(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)
            ->from(route('grupos.cronograma.index', $grupo))
            ->post(route('grupos.cronograma.store', $grupo), [
                'hora' => '18:00',
                'mensaje' => 'En 5 minutos realizaremos la sesión de fotos.',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post(route('grupos.cronograma.store', $grupo), [
                'hora' => '21:00',
                'mensaje' => 'En breve realizaremos el baile de la promoción.',
            ])
            ->assertRedirect();

        $this->assertDatabaseCount('grupo_cronogramas', 2);
        $this->assertDatabaseCount('grupo_itinerarios', 0);

        $this->actingAs($admin)
            ->get(route('grupos.cronograma.index', $grupo))
            ->assertInertia(fn ($page) => $page
                ->where('dias.0.items.0.hora', '18:00')
                ->where('dias.0.items.0.mensaje', 'En 5 minutos realizaremos la sesión de fotos.')
                ->where('dias.0.items.1.hora', '21:00')
            );

        $item = GrupoCronograma::query()->where('mensaje', 'En breve realizaremos el baile de la promoción.')->first();

        $this->actingAs($admin)
            ->put(route('grupos.cronograma.update', [$grupo, $item]), [
                'hora' => '21:30',
                'mensaje' => 'En breve realizaremos el baile de la promoción.',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->delete(route('grupos.cronograma.destroy', [$grupo, $item]))
            ->assertRedirect();

        $this->assertDatabaseMissing('grupo_cronogramas', ['id' => $item->id]);
    }

    public function test_el_cronograma_no_aparece_en_el_itinerario(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => '08:00',
            'mensaje' => 'Salida del colegio',
        ]);
        GrupoCronograma::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => '18:00',
            'mensaje' => 'En 5 minutos realizaremos la sesión de fotos.',
        ]);

        $this->actingAs($admin)
            ->get(route('grupos.itinerario.index', $grupo))
            ->assertInertia(fn ($page) => $page
                ->has('dias.0.items', 1)
                ->where('dias.0.items.0.mensaje', 'Salida del colegio')
            );

        $this->actingAs($admin)
            ->get(route('grupos.cronograma.index', $grupo))
            ->assertInertia(fn ($page) => $page
                ->has('dias.0.items', 1)
                ->where('dias.0.items.0.mensaje', 'En 5 minutos realizaremos la sesión de fotos.')
            );
    }

    public function test_no_permite_un_aviso_fuera_de_las_fechas_del_grupo(): void
    {
        $admin = $this->admin();
        $inicio = now()->addWeek();
        $grupo = $this->grupo($inicio->toDateString(), $inicio->copy()->addDay()->toDateString());

        $this->actingAs($admin)
            ->from(route('grupos.cronograma.index', $grupo))
            ->post(route('grupos.cronograma.store', $grupo), [
                'fecha' => $inicio->copy()->addDays(5)->toDateString(),
                'hora' => '18:00',
                'mensaje' => 'Fuera de rango',
            ])
            ->assertSessionHasErrors('fecha');

        $this->assertDatabaseCount('grupo_cronogramas', 0);
    }

    public function test_no_permite_agregar_una_hora_igual_o_anterior_a_la_ultima_del_dia(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.cronograma.store', $grupo), [
            'hora' => '18:00',
            'mensaje' => 'Sesión de fotos',
        ]);

        $this->actingAs($admin)
            ->from(route('grupos.cronograma.index', $grupo))
            ->post(route('grupos.cronograma.store', $grupo), [
                'hora' => '18:00',
                'mensaje' => 'Duplicado',
            ])
            ->assertSessionHasErrors('hora');

        $this->actingAs($admin)
            ->post(route('grupos.cronograma.store', $grupo), [
                'hora' => '17:00',
                'mensaje' => 'Antes del último',
            ])
            ->assertSessionHasErrors('hora');

        $this->assertDatabaseCount('grupo_cronogramas', 1);
    }

    public function test_editar_una_hora_no_recorre_los_demas_avisos(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.cronograma.store', $grupo), [
            'hora' => '18:00',
            'mensaje' => 'Fotos',
        ]);
        $this->actingAs($admin)->post(route('grupos.cronograma.store', $grupo), [
            'hora' => '21:00',
            'mensaje' => 'Baile',
        ]);

        $fotos = GrupoCronograma::query()->where('mensaje', 'Fotos')->first();

        $this->actingAs($admin)
            ->put(route('grupos.cronograma.update', [$grupo, $fotos]), [
                'hora' => '18:20',
                'mensaje' => 'Fotos',
            ])
            ->assertRedirect();

        $this->assertTrue(
            GrupoCronograma::query()->where('mensaje', 'Fotos')->where(function ($query) {
                $query->where('hora', '18:20:00')->orWhere('hora', '18:20');
            })->exists()
        );
        $this->assertTrue(
            GrupoCronograma::query()->where('mensaje', 'Baile')->where(function ($query) {
                $query->where('hora', '21:00:00')->orWhere('hora', '21:00');
            })->exists()
        );
    }

    public function test_no_permite_editar_una_hora_que_salte_el_siguiente_aviso(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.cronograma.store', $grupo), [
            'hora' => '18:00',
            'mensaje' => 'Fotos',
        ]);
        $this->actingAs($admin)->post(route('grupos.cronograma.store', $grupo), [
            'hora' => '21:00',
            'mensaje' => 'Baile',
        ]);

        $fotos = GrupoCronograma::query()->where('mensaje', 'Fotos')->first();

        $this->actingAs($admin)
            ->from(route('grupos.cronograma.index', $grupo))
            ->put(route('grupos.cronograma.update', [$grupo, $fotos]), [
                'hora' => '21:30',
                'mensaje' => 'Fotos',
            ])
            ->assertSessionHasErrors('hora');
    }

    public function test_no_permite_editar_el_aviso_de_otro_grupo(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);
        $otro = $this->grupo($fecha, $fecha);
        $aviso = GrupoCronograma::create([
            'grupo_id' => $otro->id,
            'fecha' => $fecha,
            'hora' => '18:00',
            'mensaje' => 'Baile',
        ]);

        $this->actingAs($admin)
            ->put(route('grupos.cronograma.update', [$grupo, $aviso]), [
                'hora' => '18:10',
                'mensaje' => 'Cambiado',
            ])
            ->assertNotFound();
    }

    public function test_padre_no_puede_abrir_el_cronograma(): void
    {
        $padre = User::factory()->create(['rol' => 1, 'is_admin' => false, 'estado' => true]);
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($padre)
            ->get(route('grupos.cronograma.index', $grupo))
            ->assertForbidden();
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    private function grupo(string $inicio, string $fin): Grupo
    {
        $paquete = Paquete::create([
            'nombre' => 'Paquete escolar',
            'destino' => 'Lomas de Lachay',
            'activo' => true,
        ]);

        return Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Sophianum Full Day',
            'fecha_inicio' => $inicio,
            'fecha_fin' => $fin,
            'capacidad' => 40,
            'activo' => true,
        ]);
    }
}
