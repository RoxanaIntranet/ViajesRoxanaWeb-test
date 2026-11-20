<?php

namespace Tests\Feature;

use App\Jobs\SendNfcEnvioProgramadoJob;
use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcEnvioProgramado;
use App\Models\Paquete;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use App\Models\User;
use App\Services\NfcAutomaticModeService;
use App\Services\NfcItinerarioAvisoService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NfcEnvioProgramadoTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_schedule_without_turning_on_the_live_notice(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        $cuando = now('America/Lima')->addHour()->format('Y-m-d H:i');

        $this->actingAs($admin)->post(route('nfc-modes.programar', $grupo), [
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$bus->id],
            'alcance' => 'subgrupo',
            'programado_para' => $cuando,
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseCount('nfc_avisos_subgrupo', 0);
        $this->assertDatabaseHas('nfc_envios_programados', [
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'estado' => NfcEnvioProgramado::ESTADO_PROGRAMADO,
            'alcance' => 'subgrupo',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->get(route('nfc-modes.grupo', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('programaciones', 1)
                ->where('programaciones.0.itinerario_id', $museo->id)
                ->where('programaciones.0.estado', NfcEnvioProgramado::ESTADO_PROGRAMADO)
                ->where('programaciones.0.subgrupos.0', 'Bus A'));

        Bus::assertDispatched(SendNfcEnvioProgramadoJob::class, function (SendNfcEnvioProgramadoJob $job) use ($cuando) {
            return $job->delay instanceof \DateTimeInterface
                && Carbon::instance($job->delay)->timezone('America/Lima')->format('Y-m-d H:i') === $cuando;
        });
    }

    public function test_a_tour_coordinator_cannot_schedule(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'is_admin' => false, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $item = $this->itinerario($grupo, 'Llegamos al museo');

        $this->actingAs($tc)->post(route('nfc-modes.programar', $grupo), [
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now('America/Lima')->addHour()->format('Y-m-d H:i'),
        ])->assertForbidden();

        $this->assertDatabaseCount('nfc_envios_programados', 0);
    }

    public function test_a_past_hour_is_rejected(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $item = $this->itinerario($grupo, 'Llegamos al museo');

        $this->actingAs($admin)->post(route('nfc-modes.programar', $grupo), [
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now('America/Lima')->subHour()->format('Y-m-d H:i'),
        ])->assertRedirect()->assertSessionHasErrors('programado_para');

        $this->assertDatabaseCount('nfc_envios_programados', 0);
    }

    public function test_the_server_sends_the_itinerary_message_and_a_later_scan_does_not_repeat_it(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'created_by' => $admin->id,
        ]);

        $this->artisan('avisos:enviar-programados')->assertSuccessful();

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->hijoId === $hijo->id && str_contains($job->mensajeWhatsApp, 'Llegamos al museo'));
        $this->assertDatabaseHas('nfc_envios_programados', ['estado' => NfcEnvioProgramado::ESTADO_ENVIADO]);
        $this->assertDatabaseCount('nfc_avisos_subgrupo', 0);

        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $bus->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
        ]);
        Cache::flush();
        $pulsera = PulseraNfc::factory()->asignada()->create(['hijo_id' => $hijo->id]);

        $resultado = app(NfcAutomaticModeService::class)->handle($pulsera, $admin);

        $this->assertSame('duplicate', $resultado['status']);
        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
    }

    public function test_the_queued_job_sends_at_the_peru_hour_and_a_second_pass_does_not_repeat_it(): void
    {
        Bus::fake([SendTrazabilidadWhatsAppJob::class]);
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        $envio = NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'created_by' => $admin->id,
        ]);

        (new SendNfcEnvioProgramadoJob($envio->id))->handle(app(NfcItinerarioAvisoService::class));
        $this->artisan('avisos:enviar-programados')->assertSuccessful();

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        $this->assertDatabaseHas('nfc_envios_programados', ['estado' => NfcEnvioProgramado::ESTADO_ENVIADO]);
    }

    public function test_a_future_or_cancelled_alarm_is_not_sent_by_the_job(): void
    {
        Bus::fake([SendTrazabilidadWhatsAppJob::class]);
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $item = $this->itinerario($grupo, 'Llegamos al museo');
        $futuro = NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->addHour(),
            'created_by' => $admin->id,
        ]);
        $cancelado = NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'estado' => NfcEnvioProgramado::ESTADO_CANCELADO,
            'created_by' => $admin->id,
        ]);

        $avisos = app(NfcItinerarioAvisoService::class);
        (new SendNfcEnvioProgramadoJob($futuro->id))->handle($avisos);
        (new SendNfcEnvioProgramadoJob($cancelado->id))->handle($avisos);

        Bus::assertNothingDispatched();
        $this->assertDatabaseHas('nfc_envios_programados', [
            'id' => $futuro->id,
            'estado' => NfcEnvioProgramado::ESTADO_PROGRAMADO,
        ]);
    }

    public function test_attendance_is_checked_when_the_alarm_fires(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padrePresente = User::factory()->create(['phone' => '987654321']);
        $padreAusente = User::factory()->create(['phone' => '987654322']);
        $presente = Hijo::factory()->for($padrePresente, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $ausente = Hijo::factory()->for($padreAusente, 'user')->create(['nombres' => 'Luis', 'nums_emergencia' => []]);
        $this->inscribir($presente, $grupo, $paquete, $bus);
        $this->inscribir($ausente, $grupo, $paquete, $bus);
        PresenciaViaje::registrar($bus->id, $presente->id, null, PresenciaViaje::ASISTIO, $admin->id);
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'alcance' => 'asistieron',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'created_by' => $admin->id,
        ]);

        $this->artisan('avisos:enviar-programados')->assertSuccessful();

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->hijoId === $presente->id);
        Bus::assertNotDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->hijoId === $ausente->id);
        $this->assertDatabaseHas('nfc_envios_programados', [
            'estado' => NfcEnvioProgramado::ESTADO_ENVIADO,
            'omitidos' => 1,
        ]);
    }

    public function test_cancelling_a_pending_alarm_stops_the_send(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $item = $this->itinerario($grupo, 'Llegamos al museo');
        $envio = NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->patch(route('nfc-modes.programar.cancelar', [$grupo, $envio]))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->artisan('avisos:enviar-programados')->assertSuccessful();

        Bus::assertNothingDispatched();
        $this->assertDatabaseHas('nfc_envios_programados', [
            'id' => $envio->id,
            'estado' => NfcEnvioProgramado::ESTADO_CANCELADO,
        ]);
    }

    public function test_a_sent_alarm_stays_on_the_card_as_sent(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $item = $this->itinerario($grupo, 'Llegamos al museo');
        NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'alcance' => 'subgrupo',
            'subgrupo_ids' => [$bus->id],
            'programado_para' => now()->subMinute(),
            'estado' => NfcEnvioProgramado::ESTADO_ENVIADO,
            'enviados' => 2,
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->get(route('nfc-modes.grupo', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('programaciones', 1)
                ->where('programaciones.0.estado', NfcEnvioProgramado::ESTADO_ENVIADO)
                ->where('programaciones.0.enviados', 2));
    }

    /**
     * @return array{0: Grupo, 1: Paquete}
     */
    private function grupoEnCurso(string $nombre): array
    {
        $paquete = Paquete::create(['nombre' => $nombre, 'destino' => 'Cusco', 'activo' => true]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => $nombre,
            'activo' => true,
            'fecha_inicio' => today(),
            'fecha_fin' => today()->addDays(2),
        ]);

        return [$grupo, $paquete];
    }

    private function subgrupo(Grupo $grupo, string $nombre): Subgrupo
    {
        return Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => $nombre,
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Encargado',
            'celular_encargado_principal' => '987654321',
            'capacidad_maxima' => 10,
        ]);
    }

    private function itinerario(Grupo $grupo, string $mensaje): GrupoItinerario
    {
        return GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => today()->toDateString(),
            'hora' => '08:00:00',
            'titulo' => 'Llegada',
            'mensaje' => $mensaje,
        ]);
    }

    private function inscribir(Hijo $hijo, Grupo $grupo, Paquete $paquete, Subgrupo $subgrupo): void
    {
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'usuario_id' => $hijo->user_id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'paquete_id' => $paquete->id,
        ]);
    }
}
