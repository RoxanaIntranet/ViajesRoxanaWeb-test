<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Notificacion;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Tests\TestCase;

class TrazabilidadEnviarMensajeTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_enviar_mensaje_records_trazabilidad_and_queues_whatsapp_instead_of_calling_json_pe(): void
    {
        Bus::fake();

        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo();
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana López',
            'genero' => 'femenino',
        ]);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($admin)
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => 'Ya estamos a bordo',
                'url_mapa' => 'https://maps.app.goo.gl/test',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertRedirect(route('trazabilidad.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('trazabilidad', [
            'hijo_id' => $hijo->id,
            'subgrupo_id' => $subgrupo->id,
            'descripcion' => 'Ya estamos a bordo',
        ]);

        $this->assertDatabaseHas('notificaciones', [
            'hijo_id' => $hijo->id,
            'estado' => 'encolado',
            'contexto' => 'trazabilidad',
            'destinatario' => 'padre',
            'subgrupo_id' => $subgrupo->id,
        ]);

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) use ($hijo, $padre) {
            return $job->hijoId === $hijo->id
                && $job->userId === $padre->id
                && $job->telefono === '51987654321'
                && $job->mensajeCorto === 'Ya estamos a bordo'
                && $job->notificacionId !== null
                && str_contains($job->mensajeWhatsApp, 'Su hija *Ana López*')
                && str_contains($job->mensajeWhatsApp, 'SEGUIR EL RECORRIDO');
        });
    }

    public function test_un_mensaje_con_huecos_se_envia_tal_cual_y_rellena_cada_familia(): void
    {
        Bus::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-02 23:58:00', 'America/Lima'));

        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        $padre = User::factory()->create([
            'name' => 'María López',
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo();
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana López']);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        $plantilla = "Sr {padre}, su hijo {hijo} va en el {subgrupo}.\nGrupo {grupo}.\nHora {hora}.\n{mapa}";

        $this->actingAs($admin)
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => $plantilla,
                'url_mapa' => 'https://gps.viajesroxana.com/ui/sharing/bus-1',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertRedirect(route('trazabilidad.index'));

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) use ($plantilla) {
            return $job->mensajeCorto === $plantilla
                && str_contains($job->mensajeWhatsApp, 'Sr María, su hijo Ana López va en el Bus 1.')
                && str_contains($job->mensajeWhatsApp, 'Grupo Promoción 2026.')
                && str_contains($job->mensajeWhatsApp, 'Hora 11:58 pm.')
                && str_contains($job->mensajeWhatsApp, 'https://gps.viajesroxana.com/ui/sharing/bus-1')
                && ! str_contains($job->mensajeWhatsApp, 'SEGUIR EL RECORRIDO')
                && ! str_contains($job->mensajeWhatsApp, '{hijo}');
        });
    }

    public function test_un_mensaje_con_huecos_sin_mapa_no_exige_el_enlace(): void
    {
        Bus::fake();

        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo();
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana López']);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($admin)
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => 'Su hijo {hijo} llegó al colegio.',
                'url_mapa' => '',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertRedirect(route('trazabilidad.index'));

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) {
            return str_contains($job->mensajeWhatsApp, 'Su hijo Ana López llegó al colegio.')
                && ! str_contains($job->mensajeWhatsApp, 'SEGUIR EL RECORRIDO');
        });
    }

    public function test_un_mensaje_con_hueco_de_mapa_exige_el_enlace(): void
    {
        Bus::fake();

        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo();
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($admin)
            ->from(route('trazabilidad.mensaje', $subgrupo))
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => 'Síguenos en {mapa}',
                'url_mapa' => '',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertSessionHasErrors('url_mapa');

        Bus::assertNothingDispatched();
    }

    public function test_un_comunicado_sin_plantilla_no_exige_mapa_ni_usa_el_molde(): void
    {
        Bus::fake();

        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
        $padre = User::factory()->create([
            'name' => 'María López',
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo();
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana López']);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($admin)
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => 'Estimados padres, mañana salimos a las 6 am.',
                'usar_plantilla' => false,
                'url_mapa' => '',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertRedirect(route('trazabilidad.index'));

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) {
            return $job->mensajeWhatsApp === 'Estimados padres, mañana salimos a las 6 am.';
        });
    }

    public function test_job_creates_failed_notification_when_whatsapp_token_is_missing(): void
    {
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        config(['services.whatsapp.token' => null]);

        (new SendTrazabilidadWhatsAppJob(
            $hijo->id,
            $padre->id,
            '51987654321',
            'Ya estamos a bordo',
            'Hola plantilla',
        ))->handle();

        $this->assertDatabaseHas('notificaciones', [
            'hijo_id' => $hijo->id,
            'user_id' => $padre->id,
            'celular' => '51987654321',
            'estado' => 'fallo',
        ]);
    }

    /**
     * @return array{0: Paquete, 1: Grupo, 2: Subgrupo}
     */
    private function viajeActivo(): array
    {
        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Lunahuana',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Promoción 2026',
            'fecha_inicio' => now()->toDateString(),
            'fecha_fin' => now()->addDays(2)->toDateString(),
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

        return [$paquete, $grupo, $subgrupo];
    }
}
