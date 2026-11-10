<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GrupoItinerarioTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_day_no_separa_el_itinerario_por_dias(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)
            ->get(route('grupos.itinerario.index', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grupos/Itinerario')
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
            ->get(route('grupos.itinerario.index', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grupos/Itinerario')
                ->where('esUnSoloDia', false)
                ->has('dias', 3)
                ->where('dias.0.numero', 1)
                ->where('dias.2.numero', 3)
                ->where('dias.2.fecha', $inicio->copy()->addDays(2)->toDateString())
            );
    }

    public function test_admin_puede_crear_editar_y_eliminar_mensajes_ordenados_por_hora(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)
            ->from(route('grupos.itinerario.index', $grupo))
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '06:00',
                'mensaje' => 'Salida del colegio',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '09:30',
                'mensaje' => 'Llegada a Lomas de Lachay',
            ])
            ->assertRedirect();

        $this->assertDatabaseCount('grupo_itinerarios', 2);

        $this->actingAs($admin)
            ->get(route('grupos.itinerario.index', $grupo))
            ->assertInertia(fn ($page) => $page
                ->where('dias.0.items.0.hora', '06:00')
                ->where('dias.0.items.0.mensaje', 'Salida del colegio')
                ->where('dias.0.items.1.hora', '09:30')
            );

        $item = GrupoItinerario::query()->where('hora', '09:30:00')->first()
            ?? GrupoItinerario::query()->where('hora', '09:30')->first();

        $this->assertNotNull($item);

        $this->actingAs($admin)
            ->put(route('grupos.itinerario.update', [$grupo, $item]), [
                'hora' => '08:45',
                'mensaje' => 'Llegada a Lomas de Lachay (confirmado)',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('grupo_itinerarios', [
            'id' => $item->id,
            'mensaje' => 'Llegada a Lomas de Lachay (confirmado)',
        ]);

        $this->actingAs($admin)
            ->delete(route('grupos.itinerario.destroy', [$grupo, $item]))
            ->assertRedirect();

        $this->assertDatabaseMissing('grupo_itinerarios', ['id' => $item->id]);
    }

    public function test_no_permite_un_mensaje_fuera_de_las_fechas_del_grupo(): void
    {
        $admin = $this->admin();
        $inicio = now()->addWeek();
        $grupo = $this->grupo($inicio->toDateString(), $inicio->copy()->addDay()->toDateString());

        $this->actingAs($admin)
            ->from(route('grupos.itinerario.index', $grupo))
            ->post(route('grupos.itinerario.store', $grupo), [
                'fecha' => $inicio->copy()->addDays(5)->toDateString(),
                'hora' => '07:00',
                'mensaje' => 'Fuera de rango',
            ])
            ->assertSessionHasErrors('fecha');

        $this->assertDatabaseCount('grupo_itinerarios', 0);
    }

    public function test_padre_no_puede_abrir_el_itinerario(): void
    {
        $padre = User::factory()->create(['rol' => 1, 'is_admin' => false, 'estado' => true]);
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($padre)
            ->get(route('grupos.itinerario.index', $grupo))
            ->assertForbidden();
    }

    public function test_no_permite_agregar_una_hora_igual_o_anterior_a_la_ultima_del_dia(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.itinerario.store', $grupo), [
            'hora' => '09:30',
            'mensaje' => 'Llegada',
        ]);

        $this->actingAs($admin)
            ->from(route('grupos.itinerario.index', $grupo))
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '09:30',
                'mensaje' => 'Duplicado',
            ])
            ->assertSessionHasErrors('hora');

        $this->actingAs($admin)
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '08:00',
                'mensaje' => 'Antes del último',
            ])
            ->assertSessionHasErrors('hora');

        $this->assertDatabaseCount('grupo_itinerarios', 1);
    }

    public function test_editar_una_hora_no_recorre_los_demas_hitos(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.itinerario.store', $grupo), [
            'hora' => '06:00',
            'mensaje' => 'Salida',
        ]);
        $this->actingAs($admin)->post(route('grupos.itinerario.store', $grupo), [
            'hora' => '09:30',
            'mensaje' => 'Llegada',
        ]);

        $salida = GrupoItinerario::query()->where('mensaje', 'Salida')->first();

        $this->actingAs($admin)
            ->put(route('grupos.itinerario.update', [$grupo, $salida]), [
                'hora' => '06:20',
                'mensaje' => 'Salida',
            ])
            ->assertRedirect();

        $this->assertTrue(
            GrupoItinerario::query()->where('mensaje', 'Salida')->where(function ($query) {
                $query->where('hora', '06:20:00')->orWhere('hora', '06:20');
            })->exists()
        );
        $this->assertTrue(
            GrupoItinerario::query()->where('mensaje', 'Llegada')->where(function ($query) {
                $query->where('hora', '09:30:00')->orWhere('hora', '09:30');
            })->exists()
        );
    }

    public function test_guarda_un_mensaje_libre_con_huecos_mas_largo_que_el_limite_anterior(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);
        $mensaje = 'Su hijo {hijo} llegó. '.str_repeat('Gracias por confiar. ', 30);

        $this->assertGreaterThan(500, mb_strlen($mensaje));

        $this->actingAs($admin)
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '18:00',
                'mensaje' => $mensaje,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('grupo_itinerarios', [
            'grupo_id' => $grupo->id,
            'mensaje' => $mensaje,
        ]);
    }

    public function test_no_permite_editar_una_hora_que_salte_el_siguiente_hito(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)->post(route('grupos.itinerario.store', $grupo), [
            'hora' => '06:00',
            'mensaje' => 'Salida',
        ]);
        $this->actingAs($admin)->post(route('grupos.itinerario.store', $grupo), [
            'hora' => '09:30',
            'mensaje' => 'Llegada',
        ]);

        $salida = GrupoItinerario::query()->where('mensaje', 'Salida')->first();

        $this->actingAs($admin)
            ->from(route('grupos.itinerario.index', $grupo))
            ->put(route('grupos.itinerario.update', [$grupo, $salida]), [
                'hora' => '10:00',
                'mensaje' => 'Salida',
            ])
            ->assertSessionHasErrors('hora');

        $this->assertTrue(
            GrupoItinerario::query()->where('mensaje', 'Salida')->where(function ($query) {
                $query->where('hora', '06:00:00')->orWhere('hora', '06:00');
            })->exists()
        );
    }

    public function test_guarda_un_comunicado_interno_sin_plantilla(): void
    {
        $admin = $this->admin();
        $fecha = now()->addWeek()->toDateString();
        $grupo = $this->grupo($fecha, $fecha);

        $this->actingAs($admin)
            ->post(route('grupos.itinerario.store', $grupo), [
                'hora' => '10:00',
                'titulo' => 'Aviso general',
                'mensaje' => 'Estimados padres, mañana salimos a las 6 am.',
                'visibility' => 'internal',
                'usar_plantilla' => false,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $item = GrupoItinerario::query()->first();
        $this->assertNotNull($item);
        $this->assertFalse($item->usaPlantilla());
        $this->assertSame('internal', $item->visibility);
        $this->assertFalse($item->toListado()['usar_plantilla']);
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
