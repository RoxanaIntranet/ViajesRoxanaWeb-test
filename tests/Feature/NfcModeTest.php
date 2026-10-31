<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcEventGroup;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Models\Paquete;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NfcModeTest extends TestCase
{
    use RefreshDatabase;

    public function test_automatic_mode_only_notifies_parent_and_first_additional_contact(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true]);
        $parent = User::factory()->create(['phone' => '987654321']);
        $child = Hijo::factory()->for($parent)->create(['nums_emergencia' => ['911111111', '922222222']]);
        $child->contactosEmergencia()->createMany([
            ['nombre' => 'Primero', 'telefono' => '911111111', 'parentesco' => 'Abuelo(a)', 'recibe_notificaciones' => true, 'es_principal' => true],
            ['nombre' => 'Segundo', 'telefono' => '922222222', 'parentesco' => 'Tío(a)', 'recibe_notificaciones' => true, 'es_principal' => false],
        ]);
        $bracelet = PulseraNfc::factory()->asignada()->create(['hijo_id' => $child->id]);
        $this->avisoVivo($child, 'Hola {padre}');

        app(\App\Services\NfcAutomaticModeService::class)->handle($bracelet, $admin);

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 2);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->telefono === '51987654321');
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->telefono === '51911111111');
        Bus::assertNotDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->telefono === '51922222222');
    }

    public function test_admin_can_reorder_modes(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $first = NfcMode::create(['name' => 'Primero', 'type' => 'custom', 'color' => 'red', 'message' => '1', 'sort_order' => 1]);
        $second = NfcMode::create(['name' => 'Segundo', 'type' => 'custom', 'color' => 'red', 'message' => '2', 'sort_order' => 2]);
        $third = NfcMode::create(['name' => 'Tercero', 'type' => 'custom', 'color' => 'red', 'message' => '3', 'sort_order' => 3]);

        $this->actingAs($admin)->patch(route('nfc-modes.reorder'), [
            'mode_ids' => [$third->id, $first->id, $second->id],
        ])->assertSessionHasNoErrors();

        $this->assertSame([$third->id, $first->id, $second->id], NfcMode::query()->orderBy('sort_order')->pluck('id')->all());
    }

    public function test_admin_can_manage_reorder_and_duplicate_event_groups(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $general = NfcEventGroup::query()->firstOrFail();

        $this->actingAs($admin)->post(route('nfc-event-groups.store'), ['name' => 'Día 1'])
            ->assertSessionHasNoErrors();
        $day = NfcEventGroup::query()->where('name', 'Día 1')->firstOrFail();
        $mode = NfcMode::create([
            'event_group_id' => $day->id,
            'name' => 'Salida del hotel',
            'type' => 'departure',
            'message' => '{hijo} salió del hotel.',
            'color' => 'orange',
            'visibility' => 'child',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $this->patch(route('nfc-event-groups.reorder'), ['group_ids' => [$day->id, $general->id]])
            ->assertSessionHasNoErrors();
        $this->assertSame([$day->id, $general->id], NfcEventGroup::query()->orderBy('sort_order')->pluck('id')->all());

        $this->post(route('nfc-event-groups.duplicate', $day))->assertSessionHasNoErrors();
        $copy = NfcEventGroup::query()->where('name', 'Día 1 (copia)')->firstOrFail();
        $this->assertDatabaseHas('nfc_modes', [
            'event_group_id' => $copy->id,
            'name' => $mode->name,
            'is_active' => false,
        ]);

        $this->delete(route('nfc-event-groups.destroy', $copy))->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('nfc_event_groups', ['id' => $copy->id]);
    }

    public function test_emergency_contacts_are_deduplicated_and_map_has_fallback(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true]);
        $parent = User::factory()->create(['phone' => '']);
        $child = Hijo::factory()->for($parent)->create(['nums_emergencia' => ['51987654321', '+51 987654321']]);
        $child->contactosEmergencia()->create(['nombre' => 'Rosa', 'telefono' => '51987654321', 'parentesco' => 'Madre', 'recibe_notificaciones' => true]);
        $bracelet = PulseraNfc::factory()->asignada()->create(['hijo_id' => $child->id]);
        $item = $this->avisoVivo($child, 'Hola {padre} {mapa}');
        $service = app(\App\Services\NfcAutomaticModeService::class);
        $this->assertSame('queued', $service->handle($bracelet, $admin)['status']);
        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn ($job) => $job->telefono === '51987654321' && str_contains($job->mensajeWhatsApp, 'Hola Rosa https://gps.viajesroxana.com/ui/map/objects/list'));
        $this->assertDatabaseHas('nfc_mode_scans', ['hijo_id' => $child->id, 'visibility' => 'child', 'grupo_itinerario_id' => $item->id, 'checkpoint_name' => $item->etiquetaCorta()]);
    }

    public function test_admin_can_save_map_variable_and_three_state_visibility(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)->post(route('nfc-modes.store'), [
            'name' => 'Maletas', 'type' => 'custom', 'color' => 'red', 'message' => '{hijo} {mapa}', 'visibility' => 'luggage',
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('nfc_modes', ['visibility' => 'luggage', 'message' => '{hijo} {mapa}']);
    }

    public function test_luggage_scan_records_checkpoint_even_without_recipients(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true]);
        $parent = User::factory()->create(['phone' => '']);
        $child = Hijo::factory()->for($parent)->create(['nums_emergencia' => []]);
        $bracelet = PulseraNfc::factory()->asignada()->create(['hijo_id' => $child->id, 'tipo' => PulseraNfc::TIPO_MALETA]);
        $item = $this->avisoVivo($child, '{mapa}', 'luggage');
        $this->assertSame('skipped', app(\App\Services\NfcAutomaticModeService::class)->handle($bracelet, $admin)['status']);
        $this->assertDatabaseHas('nfc_mode_scans', ['hijo_id' => $child->id, 'visibility' => 'luggage', 'grupo_itinerario_id' => $item->id, 'checkpoint_name' => $item->etiquetaCorta()]);
        Bus::assertNothingDispatched();
    }

    public function test_bracelet_url_uses_application_url_instead_of_request_host(): void
    {
        config(['app.url' => 'https://test.example']);
        $bracelet = new PulseraNfc(['tipo' => PulseraNfc::TIPO_ALUMNO, 'token' => 'ABC123']);
        $this->assertSame('https://test.example'.route('ficha-publica.show', ['token' => 'ABC123'], false), $bracelet->url_publica);
    }

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_only_admin_can_open_nfc_modes(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $parent = User::factory()->create(['is_admin' => false, 'estado' => true]);

        $this->actingAs($admin)->get(route('nfc-modes.index'))->assertOk();
        $this->actingAs($parent)->get(route('nfc-modes.index'))->assertForbidden();
    }

    public function test_activating_a_mode_deactivates_the_previous_one(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $arrival = NfcMode::create([
            'name' => 'Entrada',
            'type' => 'arrival',
            'message' => 'Llegó {hijo}',
            'color' => 'green',
            'is_active' => true,
            'created_by' => $admin->id,
        ]);
        $departure = NfcMode::create([
            'name' => 'Salida',
            'type' => 'departure',
            'message' => 'Salió {hijo}',
            'color' => 'orange',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->patch(route('nfc-modes.activate', $departure))
            ->assertRedirect();

        $this->assertFalse($arrival->fresh()->is_active);
        $this->assertTrue($departure->fresh()->is_active);
    }

    public function test_active_mode_queues_one_parent_message_and_blocks_immediate_duplicate(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $parent = User::factory()->create([
            'name' => 'Rosa Quispe',
            'phone' => '51987654321',
            'is_admin' => false,
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($parent, 'user')->create(['nombres' => 'Ana López', 'nums_emergencia' => []]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);
        $item = $this->avisoVivo($hijo, 'Hola {padre}, {hijo} llegó correctamente.');

        $first = $this->actingAs($admin)->get(route('ficha-publica.show', $pulsera->token));
        $first->assertOk()->assertInertia(fn ($page) => $page
            ->where('automatic_mode_result.status', 'queued')
            ->where('automatic_mode_result.mode.name', $item->etiquetaCorta()));

        $second = $this->actingAs($admin)->get(route('ficha-publica.show', $pulsera->token));
        $second->assertOk()->assertInertia(fn ($page) => $page
            ->where('automatic_mode_result.status', 'duplicate'));

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn (SendTrazabilidadWhatsAppJob $job) => $job->telefono === '51987654321'
            && $job->mensajeWhatsApp === 'Hola Rosa, Ana López llegó correctamente.'
        );

        $this->assertSame(1, NfcModeScan::query()->where('grupo_itinerario_id', $item->id)->count());
    }

    public function test_tc_triggers_active_mode_from_luggage_card_but_parent_and_doctor_do_not(): void
    {
        Bus::fake();

        $tc = User::factory()->create(['rol' => User::ROL_TC, 'is_admin' => false, 'estado' => true]);
        $doctor = User::factory()->create(['rol' => User::ROL_DOCTOR, 'is_admin' => false, 'estado' => true]);
        $parent = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'is_admin' => false,
            'phone' => '987654321',
            'estado' => true,
        ]);
        $child = Hijo::factory()->for($parent, 'user')->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => [],
        ]);
        $luggageTag = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $child->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $item = $this->avisoVivo($child, 'La maleta de {hijo} fue recibida.', 'luggage');

        foreach ([$parent, $doctor] as $user) {
            $this->actingAs($user)
                ->get(route('ficha-publica.maleta', $luggageTag->token))
                ->assertOk()
                ->assertInertia(fn ($page) => $page->where('automatic_mode_result', null));
        }
        Bus::assertNothingDispatched();

        $this->actingAs($tc)
            ->get(route('ficha-publica.maleta', $luggageTag->token))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('automatic_mode_result.status', 'queued')
                ->where('automatic_mode_result.mode.name', $item->etiquetaCorta()));

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        $this->assertDatabaseHas('nfc_mode_scans', [
            'grupo_itinerario_id' => $item->id,
            'pulsera_nfc_id' => $luggageTag->id,
            'hijo_id' => $child->id,
            'scanned_by' => $tc->id,
            'status' => NfcModeScan::STATUS_QUEUED,
        ]);
    }

    public function test_same_event_can_run_next_day_and_manual_resend_is_explicit(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true]);
        $parent = User::factory()->create(['phone' => '987654321']);
        $child = Hijo::factory()->for($parent, 'user')->create(['nums_emergencia' => []]);
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => today(), 'fecha_fin' => today()->addDays(3)]);
        $enrollment = Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        $mode = NfcMode::create(['name' => 'Taller', 'type' => 'custom', 'message' => '{hijo}', 'color' => 'green', 'visibility' => 'child']);
        $service = app(\App\Services\NfcAutomaticModeService::class);

        $this->assertSame('queued', $service->dispatchToChild($mode, $child, $admin, null, $enrollment)['status']);
        $this->assertSame('duplicate', $service->dispatchToChild($mode, $child, $admin, null, $enrollment)['status']);
        $this->assertSame('queued', $service->dispatchToChild($mode, $child, $admin, null, $enrollment, true)['status']);
        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 2);

        $this->travel(1)->day();
        $this->assertSame('queued', $service->dispatchToChild($mode, $child, $admin, null, $enrollment)['status']);
        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 3);
    }

    public function test_admin_can_send_to_one_subgroup_and_card_progress_counts_exclusions(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['is_admin' => true]);
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo 1', 'activo' => true, 'fecha_inicio' => today(), 'fecha_fin' => today()->addDays(2)]);
        $subgroupA = Subgrupo::create(['grupo_id' => $group->id, 'nombre' => 'A', 'tipo_encargado_principal' => 'padre', 'nombre_encargado_principal' => 'Encargado A', 'celular_encargado_principal' => '987654321', 'capacidad_maxima' => 10]);
        $subgroupB = Subgrupo::create(['grupo_id' => $group->id, 'nombre' => 'B', 'tipo_encargado_principal' => 'padre', 'nombre_encargado_principal' => 'Encargado B', 'celular_encargado_principal' => '987654322', 'capacidad_maxima' => 10]);
        $parents = collect([
            User::factory()->create(['phone' => '987654311']),
            User::factory()->create(['phone' => '987654312']),
            User::factory()->create(['phone' => '987654313']),
        ]);
        $children = $parents->map(fn (User $parent, int $index) => Hijo::factory()->for($parent, 'user')->create(['nombres' => 'Alumno '.($index + 1), 'nums_emergencia' => []]));
        foreach ($children as $index => $child) {
            Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $child->user_id, 'grupo_id' => $group->id, 'subgrupo_id' => $index < 2 ? $subgroupA->id : $subgroupB->id, 'paquete_id' => $package->id]);
        }
        $mode = NfcMode::create(['name' => 'Museo', 'type' => 'custom', 'message' => '{hijo}', 'color' => 'red', 'visibility' => 'child']);

        $this->actingAs($admin)->post(route('nfc-modes.send-group', $mode), [
            'group_id' => $group->id,
            'subgroup_id' => $subgroupA->id,
            'students' => [
                ['hijo_id' => $children[0]->id, 'status' => 'participating'],
                ['hijo_id' => $children[1]->id, 'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY],
            ],
        ])->assertSessionHasNoErrors();

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        $this->assertDatabaseMissing('nfc_mode_scans', ['nfc_mode_id' => $mode->id, 'hijo_id' => $children[2]->id]);

        $this->get(route('nfc-modes.index'))->assertOk()->assertInertia(fn ($page) => $page
            ->component('NfcModes/Index')
            ->where('grupos.0.nombre', 'Grupo 1')
            ->where('grupos.0.subgrupos_count', 2)
            ->where('grupos.0.avisos_vivos_count', 0));
    }

    public function test_admin_can_send_a_mode_to_a_group_with_activity_and_trip_exclusions(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create([
            'paquete_id' => $package->id,
            'nombre' => 'Grupo 1',
            'activo' => true,
            'fecha_inicio' => today(),
            'fecha_fin' => today()->addDays(3),
        ]);

        $parents = collect([
            User::factory()->create(['phone' => '987654321']),
            User::factory()->create(['phone' => '987654322']),
            User::factory()->create(['phone' => '987654323']),
        ]);
        $children = $parents->map(fn (User $parent, int $index) => Hijo::factory()
            ->for($parent, 'user')
            ->create(['nombres' => 'Estudiante '.($index + 1), 'nums_emergencia' => []]));

        $children->each(function (Hijo $child) use ($group, $package) {
            Inscripcion::create([
                'hijo_id' => $child->id,
                'usuario_id' => $child->user_id,
                'grupo_id' => $group->id,
                'paquete_id' => $package->id,
            ]);
        });

        $mode = NfcMode::create([
            'name' => 'Salida al museo',
            'type' => 'custom',
            'message' => '{hijo} salió con su grupo.',
            'color' => 'green',
            'visibility' => 'child',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->post(route('nfc-modes.send-group', $mode), [
            'group_id' => $group->id,
            'students' => [
                ['hijo_id' => $children[0]->id, 'status' => 'participating'],
                ['hijo_id' => $children[1]->id, 'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY],
                ['hijo_id' => $children[2]->id, 'status' => NfcModeScan::STATUS_ABSENT_TRIP],
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn (SendTrazabilidadWhatsAppJob $job) => $job->hijoId === $children[0]->id
        );
        $this->assertDatabaseHas('nfc_mode_scans', [
            'nfc_mode_id' => $mode->id,
            'hijo_id' => $children[0]->id,
            'grupo_id' => $group->id,
            'status' => NfcModeScan::STATUS_QUEUED,
        ]);
        $this->assertDatabaseHas('nfc_mode_scans', [
            'nfc_mode_id' => $mode->id,
            'hijo_id' => $children[1]->id,
            'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY,
        ]);
        $this->assertDatabaseHas('inscripciones', [
            'hijo_id' => $children[2]->id,
            'grupo_id' => $group->id,
            'trip_attendance_status' => Inscripcion::NO_ASISTE_VIAJE,
        ]);

        $secondMode = NfcMode::create([
            'name' => 'Llegada al hotel',
            'type' => 'arrival',
            'message' => '{hijo} llegó al hotel.',
            'color' => 'orange',
            'visibility' => 'child',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->post(route('nfc-modes.send-group', $secondMode), [
            'group_id' => $group->id,
            'students' => [
                ['hijo_id' => $children[1]->id, 'status' => 'participating'],
                ['hijo_id' => $children[2]->id, 'status' => 'participating'],
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 2);
        $this->assertDatabaseHas('nfc_mode_scans', [
            'nfc_mode_id' => $secondMode->id,
            'hijo_id' => $children[1]->id,
            'status' => NfcModeScan::STATUS_QUEUED,
        ]);
        $this->assertDatabaseMissing('nfc_mode_scans', [
            'nfc_mode_id' => $secondMode->id,
            'hijo_id' => $children[2]->id,
        ]);
    }

    /**
     * El escaneo ya no mira un modo global: el alumno tiene que estar
     * inscrito hoy y su subgrupo tiene que tener este aviso encendido.
     */
    private function avisoVivo(Hijo $hijo, string $mensaje, string $visibility = 'child'): GrupoItinerario
    {
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create([
            'paquete_id' => $package->id,
            'nombre' => 'Grupo',
            'activo' => true,
            'fecha_inicio' => today(),
            'fecha_fin' => today()->addDays(3),
        ]);
        $subgroup = Subgrupo::create([
            'grupo_id' => $group->id,
            'nombre' => 'Bus',
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Encargado',
            'celular_encargado_principal' => '987654321',
            'capacidad_maxima' => 10,
        ]);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'usuario_id' => $hijo->user_id,
            'grupo_id' => $group->id,
            'subgrupo_id' => $subgroup->id,
            'paquete_id' => $package->id,
        ]);
        $item = GrupoItinerario::create([
            'grupo_id' => $group->id,
            'fecha' => today()->toDateString(),
            'hora' => '08:00:00',
            'mensaje' => $mensaje,
        ]);
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $subgroup->id,
            'grupo_id' => $group->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => $visibility,
        ]);

        return $item;
    }
}
