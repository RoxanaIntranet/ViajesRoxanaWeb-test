<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcModeScan;
use App\Models\Paquete;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use App\Models\User;
use App\Services\NfcAutomaticModeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NfcItinerarioAvisoTest extends TestCase
{
    use RefreshDatabase;

    public function test_scanning_one_bus_does_not_send_the_other_bus_message(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Grupo');
        $busA = $this->subgrupo($grupo, 'Bus A');
        $busB = $this->subgrupo($grupo, 'Bus B');
        $padreA = User::factory()->create(['phone' => '987654321']);
        $padreB = User::factory()->create(['phone' => '987654322']);
        $hijoA = Hijo::factory()->for($padreA, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $hijoB = Hijo::factory()->for($padreB, 'user')->create(['nombres' => 'Luis', 'nums_emergencia' => []]);
        $this->inscribir($hijoA, $grupo, $paquete, $busA);
        $this->inscribir($hijoB, $grupo, $paquete, $busB);
        $salida = $this->itinerario($grupo, 'Salimos del colegio');
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $busA->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $salida->id,
            'visibility' => 'child',
        ]);
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $busB->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
        ]);
        $pulseraA = PulseraNfc::factory()->asignada()->create(['hijo_id' => $hijoA->id]);

        $resultado = app(NfcAutomaticModeService::class)->handle($pulseraA, $admin);

        $this->assertSame('queued', $resultado['status']);
        $this->assertSame($salida->etiquetaCorta(), $resultado['mode']['name']);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => str_contains($job->mensajeWhatsApp, 'Salimos del colegio'));
        Bus::assertNotDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => str_contains($job->mensajeWhatsApp, 'Llegamos al museo'));
    }

    public function test_scanning_a_comunicado_does_not_wrap_it_in_the_template(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Grupo');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['name' => 'María López', 'phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $comunicado = $this->itinerario($grupo, 'Estimados padres, mañana salimos a las 6 am.');
        $comunicado->update(['usar_plantilla' => false]);
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $bus->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $comunicado->id,
            'visibility' => 'internal',
        ]);
        $pulsera = PulseraNfc::factory()->asignada()->create(['hijo_id' => $hijo->id]);

        $resultado = app(NfcAutomaticModeService::class)->handle($pulsera, $admin);

        $this->assertSame('queued', $resultado['status']);
        Bus::assertDispatched(
            SendTrazabilidadWhatsAppJob::class,
            fn ($job) => $job->mensajeWhatsApp === 'Estimados padres, mañana salimos a las 6 am.',
        );
    }

    public function test_activating_replaces_only_the_checked_subgroups(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $busA = $this->subgrupo($grupo, 'Bus A');
        $busB = $this->subgrupo($grupo, 'Bus B');
        $salida = $this->itinerario($grupo, 'Salimos del colegio');
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $busB->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $salida->id,
            'visibility' => 'child',
        ]);

        $this->actingAs($admin)->post(route('nfc-modes.activar', $grupo), [
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$busA->id],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseHas('nfc_avisos_subgrupo', [
            'subgrupo_id' => $busA->id,
            'grupo_itinerario_id' => $museo->id,
        ]);
        $this->assertDatabaseHas('nfc_avisos_subgrupo', [
            'subgrupo_id' => $busB->id,
            'grupo_itinerario_id' => $salida->id,
        ]);
        $this->assertSame(2, NfcAvisoSubgrupo::query()->count());

        $this->actingAs($admin)->get(route('nfc-modes.grupo', $grupo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('NfcModes/Show')
                ->has('subgrupos', 2)
                ->where('subgrupos.0.nombre', 'Bus A')
                ->where('subgrupos.0.aviso.itinerario_id', $museo->id)
                ->where('subgrupos.1.nombre', 'Bus B')
                ->where('subgrupos.1.aviso.itinerario_id', $salida->id)
                ->where('dias.0.items.1.mensaje', 'Llegamos al museo'));
    }

    public function test_sending_to_one_child_does_not_change_the_live_notice(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $salida = $this->itinerario($grupo, 'Salimos del colegio');
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $bus->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $salida->id,
            'visibility' => 'child',
        ]);

        $this->actingAs($admin)->post(route('nfc-modes.enviar', $grupo), [
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'hijo_id' => $hijo->id,
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseHas('nfc_avisos_subgrupo', [
            'subgrupo_id' => $bus->id,
            'grupo_itinerario_id' => $salida->id,
        ]);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => str_contains($job->mensajeWhatsApp, 'Llegamos al museo'));
    }

    public function test_mass_send_can_limit_itself_to_students_marked_present(): void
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
        PresenciaViaje::registrar($bus->id, $ausente->id, null, PresenciaViaje::FALTO, $admin->id);
        $museo = $this->itinerario($grupo, 'Llegamos al museo');

        $this->actingAs($admin)->post(route('nfc-modes.enviar', $grupo), [
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$bus->id],
            'alcance' => 'asistieron',
        ])->assertRedirect()->assertSessionHasNoErrors();

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->hijoId === $presente->id);
        Bus::assertNotDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->hijoId === $ausente->id);
    }

    public function test_index_lists_only_groups_traveling_today(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$enCurso] = $this->grupoEnCurso('Hoy');
        $paquete = Paquete::create(['nombre' => 'Otro', 'destino' => 'Puno', 'activo' => true]);
        Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'La semana pasada',
            'activo' => true,
            'fecha_inicio' => today()->subDays(10),
            'fecha_fin' => today()->subDay(),
        ]);

        $this->actingAs($admin)->get(route('nfc-modes.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('NfcModes/Index')
                ->has('grupos', 1)
                ->where('grupos.0.id', $enCurso->id)
                ->where('grupos.0.nombre', 'Hoy')
                ->where('grupos.0.activo', false));
    }

    public function test_deactivating_turns_off_only_the_checked_subgroups(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        [$grupo] = $this->grupoEnCurso('Promoción');
        $busA = $this->subgrupo($grupo, 'Bus A');
        $busB = $this->subgrupo($grupo, 'Bus B');
        $museo = $this->itinerario($grupo, 'Llegamos al museo');
        $museo->update(['titulo' => 'Llegada al museo']);
        foreach ([$busA, $busB] as $bus) {
            NfcAvisoSubgrupo::create([
                'subgrupo_id' => $bus->id,
                'grupo_id' => $grupo->id,
                'grupo_itinerario_id' => $museo->id,
                'visibility' => 'child',
            ]);
        }

        $this->actingAs($admin)->post(route('nfc-modes.desactivar', $grupo), [
            'grupo_itinerario_id' => $museo->id,
            'visibility' => 'child',
            'subgrupo_ids' => [$busA->id],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseMissing('nfc_avisos_subgrupo', ['subgrupo_id' => $busA->id]);
        $this->assertDatabaseHas('nfc_avisos_subgrupo', [
            'subgrupo_id' => $busB->id,
            'grupo_itinerario_id' => $museo->id,
        ]);
    }

    public function test_a_second_tc_does_not_send_the_same_student_twice(): void
    {
        Bus::fake();
        $primero = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $segundo = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $padre = User::factory()->create(['phone' => '987654321']);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana', 'nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $item = $this->itinerario($grupo, 'Salimos del colegio');
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $bus->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
        ]);
        $pulsera = PulseraNfc::factory()->asignada()->create(['hijo_id' => $hijo->id]);
        $servicio = app(NfcAutomaticModeService::class);

        $this->assertSame('queued', $servicio->handle($pulsera, $primero)['status']);
        Cache::flush();
        $this->assertSame('duplicate', $servicio->handle($pulsera, $segundo)['status']);
        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
    }

    public function test_parent_itinerary_shows_the_title_and_not_the_whatsapp_text(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        [$grupo, $paquete] = $this->grupoEnCurso('Promoción');
        $bus = $this->subgrupo($grupo, 'Bus A');
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nums_emergencia' => []]);
        $this->inscribir($hijo, $grupo, $paquete, $bus);
        $largo = 'Hola {padre}, te confirmamos que {hijo} ya llegó al hotel con su grupo.';
        $hotel = $this->itinerario($grupo, $largo);
        $hotel->update(['titulo' => 'Llegada al hotel', 'visibility' => 'child']);
        $maleta = $this->itinerario($grupo, 'La maleta ya está en el hotel.');
        $maleta->update(['titulo' => 'Maleta en hotel', 'visibility' => 'luggage']);

        $this->actingAs($padre)->getJson(route('web.hijo.location.checkpoints', $hijo))
            ->assertOk()
            ->assertJsonCount(1, 'checkpoints')
            ->assertJsonPath('checkpoints.0.description', 'Llegada al hotel')
            ->assertJsonPath('checkpoints.0.status', 'pending')
            ->assertJsonMissing(['description' => $largo]);

        NfcModeScan::create([
            'grupo_itinerario_id' => $hotel->id,
            'hijo_id' => $hijo->id,
            'grupo_id' => $grupo->id,
            'visibility' => 'child',
            'checkpoint_name' => $hotel->etiquetaCorta(),
            'status' => 'queued',
            'recipients' => 1,
        ]);

        $this->getJson(route('web.hijo.location.checkpoints', $hijo))
            ->assertOk()
            ->assertJsonCount(1, 'checkpoints')
            ->assertJsonPath('checkpoints.0.description', 'Llegada al hotel')
            ->assertJsonPath('checkpoints.0.status', 'completed');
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
