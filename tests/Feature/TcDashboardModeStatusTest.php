<?php

namespace Tests\Feature;

use App\Models\NfcEventGroup;
use App\Models\NfcMode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TcDashboardModeStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_tc_dashboard_shows_the_mode_activated_by_admin(): void
    {
        $tc = User::factory()->create([
            'rol' => User::ROL_TC,
            'is_admin' => false,
            'email_verified_at' => now(),
        ]);
        $eventGroup = NfcEventGroup::create(['name' => 'Día 1', 'sort_order' => 1]);
        $mode = NfcMode::create([
            'event_group_id' => $eventGroup->id,
            'name' => 'Llegada al hotel',
            'message' => '{hijo}',
            'type' => 'arrival',
            'color' => 'green',
            'visibility' => 'child',
            'is_active' => true,
            'activated_at' => now(),
        ]);

        $this->actingAs($tc)->get(route('dashboard-tc'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('TcDashboard/TcDashboard')
                ->where('activeMode.id', $mode->id)
                ->where('activeMode.name', 'Llegada al hotel')
                ->where('activeMode.visibility', 'child')
                ->where('activeMode.event_group', 'Día 1')
            );
    }
}
