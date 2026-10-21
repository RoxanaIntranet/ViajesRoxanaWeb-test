<?php
namespace Tests\Feature;
use App\Models\{Grupo, Hijo, Inscripcion, Paquete, User};
use App\Services\GpsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class HijoLocationTest extends TestCase
{
    use RefreshDatabase;
    private function family(): array
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $group = Grupo::create(['nombre' => 'Grupo', 'activo' => true, 'paquete_id' => $package->id, 'gps_device_id' => 7, 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay()]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'paquete_id' => $package->id, 'grupo_id' => $group->id]);
        return [$parent, $child, $group];
    }
    public function test_parent_sees_only_assigned_group_device(): void
    {
        [$parent, $child, $group] = $this->family();
        $this->mock(GpsService::class, function ($mock) use ($group) {
            $mock->shouldReceive('forGroup')->once()->withArgs(fn ($value) => $value->id === $group->id)
                ->andReturn(['lat' => -12.1, 'lng' => -77.2, 'timestamp' => now()->toISOString(), 'status' => 'online', 'name' => 'Bus']);
        });
        $this->actingAs($parent)->getJson(route('web.hijo.location.last', $child))->assertOk()
            ->assertJsonPath('location.latitude', -12.1)->assertJsonPath('location.descripcion', 'Bus');
    }
    public function test_no_device_returns_empty_and_outage_returns_unavailable(): void
    {
        [$parent, $child, $group] = $this->family();
        $group->update(['gps_device_id' => null]);
        $this->actingAs($parent)->getJson(route('web.hijo.location.last', $child))->assertOk()->assertJsonPath('location', null);
        $this->mock(GpsService::class, fn ($mock) => $mock->shouldReceive('forGroup')->andThrow(new \RuntimeException()));
        $this->getJson(route('web.hijo.location.last', $child))->assertStatus(503)->assertJsonPath('location', null);
    }
    public function test_other_parent_cannot_read_child_location(): void
    {
        [, $child] = $this->family();
        $this->actingAs(User::factory()->create(['rol' => 1]))->getJson(route('web.hijo.location.last', $child))->assertForbidden();
    }

    public function test_device_list_is_admin_only_and_simulation_route_is_removed(): void
    {
        [$parent, $child] = $this->family();
        $this->actingAs($parent)->getJson(route('gps.devices'))->assertForbidden();
        $this->postJson('/hijo-location/'.$child->id.'/simulate', [])->assertNotFound();
        $this->mock(GpsService::class, fn ($mock) => $mock->shouldReceive('devices')->once()->andReturn([]));
        $this->actingAs(User::factory()->create(['is_admin' => true]))->getJson(route('gps.devices'))->assertOk()->assertJsonPath('devices', []);
    }

}
