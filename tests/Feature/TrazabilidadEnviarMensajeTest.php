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
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Tests\TestCase;

class TrazabilidadEnviarMensajeTest extends TestCase
{
    use RefreshDatabase;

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
        $this->assertSame(0, Notificacion::query()->count());

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) use ($hijo, $padre) {
            return $job->hijoId === $hijo->id
                && $job->userId === $padre->id
                && $job->telefono === '51987654321'
                && $job->mensajeCorto === 'Ya estamos a bordo'
                && str_contains($job->mensajeWhatsApp, 'Ana López');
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
