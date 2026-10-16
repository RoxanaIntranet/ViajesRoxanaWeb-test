<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Hijo;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NfcModeTest extends TestCase
{
    use RefreshDatabase;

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
        $hijo = Hijo::factory()->for($parent, 'user')->create(['nombres' => 'Ana López']);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);
        $mode = NfcMode::create([
            'name' => 'Entrada',
            'type' => 'arrival',
            'message' => 'Hola {padre}, {hijo} llegó correctamente.',
            'color' => 'green',
            'is_active' => true,
            'created_by' => $admin->id,
            'activated_at' => now(),
        ]);

        $first = $this->actingAs($admin)->get(route('ficha-publica.show', $pulsera->token));
        $first->assertOk()->assertInertia(fn ($page) => $page
            ->where('automatic_mode_result.status', 'queued')
            ->where('automatic_mode_result.mode.name', 'Entrada'));

        $second = $this->actingAs($admin)->get(route('ficha-publica.show', $pulsera->token));
        $second->assertOk()->assertInertia(fn ($page) => $page
            ->where('automatic_mode_result.status', 'duplicate'));

        Bus::assertDispatchedTimes(SendTrazabilidadWhatsAppJob::class, 1);
        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, fn (SendTrazabilidadWhatsAppJob $job) =>
            $job->telefono === '51987654321'
            && $job->mensajeWhatsApp === 'Hola Rosa, Ana López llegó correctamente.'
        );

        $this->assertSame(1, NfcModeScan::query()->where('nfc_mode_id', $mode->id)->count());
    }
}
