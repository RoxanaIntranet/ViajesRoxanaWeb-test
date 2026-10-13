<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Grupo;
use App\Models\GrupoCronograma;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\Trazabilidad;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Tests\TestCase;

class MensajeAlumnoTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_envia_el_texto_directo_al_celular_del_alumno_sin_registrar_trazabilidad(): void
    {
        Bus::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-09 11:45:00', 'America/Lima'));

        [$admin, $padre, $paquete, $grupo, $subgrupo] = $this->escenario();
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana López',
            'celular' => '51987654321',
        ]);
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);

        $this->actingAs($admin)
            ->post(route('mensajes-alumnos.enviar', $subgrupo), [
                'mensaje' => 'Hola {hijo}, reunión del {subgrupo} a las {hora}.',
                'url_mapa' => '',
            ])
            ->assertRedirect(route('mensajes-alumnos.index'))
            ->assertSessionHas('success');

        $this->assertSame(0, Trazabilidad::query()->count());
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function ($job) use ($hijo, $padre) {
            return $job->hijoId === $hijo->id
                && $job->userId === $padre->id
                && $job->telefono === '51987654321'
                && $job->contexto === 'mensaje-alumno'
                && $job->mensajeWhatsApp === 'Hola Ana, reunión del Bus 1 a las 11:45 am.';
        });
    }

    public function test_sin_huecos_envia_exactamente_el_texto_escrito(): void
    {
        Bus::fake();
        [$admin, $padre, $paquete, $grupo, $subgrupo] = $this->escenario();
        $hijo = Hijo::factory()->for($padre, 'user')->create(['celular' => '987654321']);
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);

        $this->actingAs($admin)
            ->post(route('mensajes-alumnos.enviar', $subgrupo), [
                'mensaje' => 'Reúnanse en la recepción del hotel.',
                'url_mapa' => '',
            ])
            ->assertRedirect(route('mensajes-alumnos.index'));

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function ($job) {
            return $job->telefono === '51987654321'
                && $job->mensajeWhatsApp === 'Reúnanse en la recepción del hotel.';
        });
    }

    public function test_deduplica_un_celular_compartido_y_reune_los_nombres(): void
    {
        Bus::fake();
        [$admin, $padre, $paquete, $grupo, $subgrupo] = $this->escenario();

        foreach (['Ana López', 'Luis López'] as $nombre) {
            $hijo = Hijo::factory()->for($padre, 'user')->create([
                'nombres' => $nombre,
                'celular' => '51987654321',
            ]);
            $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        }

        $this->actingAs($admin)
            ->post(route('mensajes-alumnos.enviar', $subgrupo), [
                'mensaje' => 'Hola {hijo}.',
                'url_mapa' => '',
            ])
            ->assertRedirect(route('mensajes-alumnos.index'));

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        Bus::assertDispatched(
            SendTrazabilidadWhatsAppJob::class,
            fn ($job) => $job->mensajeWhatsApp === 'Hola Ana, Luis.'
        );
    }

    public function test_el_formulario_muestra_el_cronograma_del_grupo_a_cada_subgrupo(): void
    {
        [$admin, , , $grupo, $subgrupo] = $this->escenario();
        $otro = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => 'Bus 2',
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999998',
            'capacidad_maxima' => 40,
            'activo' => true,
        ]);
        $fecha = $grupo->fecha_inicio->toDateString();

        GrupoCronograma::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => '18:00',
            'mensaje' => 'En 5 minutos realizaremos la sesión de fotos.',
        ]);
        GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => '08:00',
            'mensaje' => 'Salida del colegio',
        ]);

        foreach ([$subgrupo, $otro] as $bus) {
            $this->actingAs($admin)
                ->get(route('mensajes-alumnos.mensaje', $bus))
                ->assertOk()
                ->assertInertia(fn ($page) => $page
                    ->component('MensajesAlumnos/Mensaje')
                    ->where('diasCronograma.0.fecha', $fecha)
                    ->has('diasCronograma.0.items', 1)
                    ->where('diasCronograma.0.items.0.hora', '18:00')
                    ->where('diasCronograma.0.items.0.mensaje', 'En 5 minutos realizaremos la sesión de fotos.')
                );
        }
    }

    public function test_exige_mapa_solo_cuando_el_mensaje_usa_el_hueco(): void
    {
        Bus::fake();
        [$admin, $padre, $paquete, $grupo, $subgrupo] = $this->escenario();
        $hijo = Hijo::factory()->for($padre, 'user')->create(['celular' => '51987654321']);
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);

        $this->actingAs($admin)
            ->from(route('mensajes-alumnos.mensaje', $subgrupo))
            ->post(route('mensajes-alumnos.enviar', $subgrupo), [
                'mensaje' => 'Ubicación: {mapa}',
                'url_mapa' => '',
            ])
            ->assertRedirect(route('mensajes-alumnos.mensaje', $subgrupo))
            ->assertSessionHasErrors('url_mapa');

        Bus::assertNothingDispatched();
    }

    private function escenario(): array
    {
        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        $padre = User::factory()->create([
            'name' => 'María López',
            'rol' => User::ROL_PADRE,
            'estado' => true,
        ]);
        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Lunahuaná',
            'activo' => true,
        ]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Promoción 2026',
            'fecha_inicio' => now()->toDateString(),
            'fecha_fin' => now()->addDay()->toDateString(),
            'capacidad' => 40,
            'activo' => true,
        ]);
        $subgrupo = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => 'Bus 1',
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => 40,
            'activo' => true,
        ]);

        return [$admin, $padre, $paquete, $grupo, $subgrupo];
    }

    private function inscribir(
        Hijo $hijo,
        User $padre,
        Paquete $paquete,
        Grupo $grupo,
        Subgrupo $subgrupo,
    ): void {
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);
    }
}
