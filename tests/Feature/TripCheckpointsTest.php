<?php
namespace Tests\Feature;
use App\Models\{Grupo, Hijo, Inscripcion, NfcEventGroup, NfcMode, NfcModeScan, Paquete, PulseraNfc, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class TripCheckpointsTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_checkpoints_follow_configured_mode_order(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        NfcMode::create(['name' => 'Segundo', 'message' => '2', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'sort_order' => 2]);
        NfcMode::create(['name' => 'Primero', 'message' => '1', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'sort_order' => 1]);

        $this->actingAs($parent)->getJson(route('web.hijo.location.checkpoints', $child))
            ->assertOk()
            ->assertJsonPath('checkpoints.0.description', 'Primero')
            ->assertJsonPath('checkpoints.1.description', 'Segundo');
    }

    public function test_parent_checkpoints_follow_event_group_order_before_mode_order(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        $dayTwo = NfcEventGroup::create(['name' => 'Día 2', 'sort_order' => 2]);
        $dayOne = NfcEventGroup::create(['name' => 'Día 1', 'sort_order' => 1]);
        NfcMode::create(['event_group_id' => $dayTwo->id, 'name' => 'Cena', 'message' => '2', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'sort_order' => 1]);
        NfcMode::create(['event_group_id' => $dayOne->id, 'name' => 'Desayuno', 'message' => '1', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'sort_order' => 1]);

        $this->actingAs($parent)->getJson(route('web.hijo.location.checkpoints', $child))
            ->assertOk()
            ->assertJsonPath('checkpoints.0.description', 'Desayuno')
            ->assertJsonPath('checkpoints.0.event_group_name', 'Día 1')
            ->assertJsonPath('checkpoints.0.event_group_id', $dayOne->id)
            ->assertJsonPath('checkpoints.1.description', 'Cena')
            ->assertJsonPath('checkpoints.1.event_group_name', 'Día 2')
            ->assertJsonPath('checkpoints.1.event_group_id', $dayTwo->id);
    }
    public function test_visible_mode_appears_before_scanning_and_is_confirmed_without_duplicate(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        $mode = NfcMode::create(['name' => 'Entrada Peru', 'message' => '{mapa}', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'is_active' => false]);
        $url = route('web.hijo.location.checkpoints', $child);
        $this->actingAs($parent)->getJson($url)->assertOk()->assertJsonCount(1, 'checkpoints')
            ->assertJsonPath('checkpoints.0.description', 'Entrada Peru')
            ->assertJsonPath('checkpoints.0.status', 'pending')->assertJsonPath('checkpoints.0.timestamp', null);
        $this->getJson($url.'?visibility=luggage')->assertJsonCount(0, 'checkpoints');
        $mode->update(['visibility' => 'internal']);
        $this->getJson($url)->assertJsonCount(0, 'checkpoints');
        $mode->update(['visibility' => 'child']);
        $bracelet = PulseraNfc::factory()->asignada()->create(['hijo_id' => $child->id]);
        NfcModeScan::create(['nfc_mode_id' => $mode->id, 'pulsera_nfc_id' => $bracelet->id, 'hijo_id' => $child->id, 'grupo_id' => $group->id, 'visibility' => 'child', 'checkpoint_name' => $mode->name, 'status' => 'skipped']);
        $this->getJson($url)->assertOk()->assertJsonCount(1, 'checkpoints')->assertJsonPath('checkpoints.0.status', 'completed');
    }

    public function test_tracking_marks_skipped_order_as_missed_and_advances_to_the_real_next_event(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        $eventGroup = NfcEventGroup::create(['name' => 'Día 1', 'sort_order' => 1]);
        $modes = collect(['Entrada', 'Actividad omitida', 'Salida', 'Regreso'])->map(fn (string $name, int $index) => NfcMode::create([
            'event_group_id' => $eventGroup->id, 'name' => $name, 'message' => $name,
            'type' => 'custom', 'color' => 'green', 'visibility' => 'child', 'sort_order' => $index + 1,
        ]));
        foreach ([0, 2] as $modeIndex) {
            NfcModeScan::create([
                'nfc_mode_id' => $modes[$modeIndex]->id, 'hijo_id' => $child->id,
                'grupo_id' => $group->id, 'visibility' => 'child',
                'checkpoint_name' => $modes[$modeIndex]->name, 'status' => NfcModeScan::STATUS_RECORDED,
            ]);
        }

        $this->actingAs($parent)->getJson(route('web.hijo.location.checkpoints', $child))
            ->assertOk()
            ->assertJsonPath('checkpoints.0.tracking_status', 'completed')
            ->assertJsonPath('checkpoints.1.tracking_status', 'missed')
            ->assertJsonPath('checkpoints.2.tracking_status', 'completed')
            ->assertJsonPath('checkpoints.3.tracking_status', 'next');
    }

    public function test_child_pdf_is_available_after_first_day_and_includes_planned_checkpoints(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => today(), 'fecha_fin' => today()->addDays(2)]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        NfcMode::create(['name' => 'Salida del hotel', 'message' => '{hijo}', 'type' => 'custom', 'color' => 'green', 'visibility' => 'child']);
        $url = route('web.hijo.location.checkpoints.pdf', ['hijo' => $child->id, 'grupo_id' => $group->id]);
        $this->actingAs($parent)->get($url)->assertForbidden();
        $this->travel(1)->day();
        $this->get($url)->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    public function test_checkpoints_are_isolated_by_child_group_and_visibility(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo', 'activo' => true, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        $bracelet = PulseraNfc::factory()->asignada()->create(['hijo_id' => $child->id]);
        $mode = NfcMode::create(['name' => 'Llegada', 'message' => '{hijo}', 'type' => 'arrival', 'color' => 'green']);
        foreach (['child', 'luggage', 'internal'] as $visibility) {
            NfcModeScan::create(['nfc_mode_id' => $mode->id, 'pulsera_nfc_id' => $bracelet->id, 'hijo_id' => $child->id, 'grupo_id' => $group->id, 'visibility' => $visibility, 'checkpoint_name' => $visibility, 'status' => 'skipped']);
        }
        $url = route('web.hijo.location.checkpoints', $child);
        $this->actingAs($parent)->getJson($url)->assertOk()->assertJsonCount(1, 'checkpoints')->assertJsonPath('checkpoints.0.description', 'child');
        $this->getJson($url.'?visibility=luggage')->assertOk()->assertJsonCount(1, 'checkpoints')->assertJsonPath('checkpoints.0.description', 'luggage');
        $this->getJson($url.'?visibility=internal')->assertUnprocessable();
        $this->getJson($url.'?grupo_id=999999')->assertOk()->assertJsonCount(0, 'checkpoints');
        $pdf = route('web.hijo.location.checkpoints.pdf', $child);
        $this->get($pdf)->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->actingAs(User::factory()->create(['rol' => 1]))->getJson($url)->assertForbidden();
    }
}
