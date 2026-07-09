<?php

namespace Tests\Feature;

use App\Models\Hijo;
use App\Models\PulseraNfc;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class FichaPublicaNfcTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->ensureSchema();
    }

    private function ensureSchema(): void
    {
        if (Schema::hasTable('pulseras_nfc')) {
            return;
        }

        $paths = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/2025_08_20_222336_create_hijos_table.php',
            'database/migrations/2025_09_15_120000_add_password_hijo_to_hijos_table.php',
            'database/migrations/2025_10_04_003239_add_ver_fichas_to_hijos_table.php',
            'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
        ];

        foreach ($paths as $path) {
            Artisan::call('migrate', ['--path' => $path, '--force' => true]);
        }
    }

    public function test_returns_404_for_unknown_token(): void
    {
        $this->get(route('ficha-publica.show', ['token' => str_repeat('A', 32)]))
            ->assertNotFound();
    }

    public function test_shows_basic_child_info_when_bracelet_is_assigned(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Ana María López',
            'fecha_nacimiento' => '2012-05-15',
            'nums_emergencia' => ['999888777', '988777666'],
            'doc_numero' => '12345678',
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/Show')
                ->where('disponible', true)
                ->where('ficha.nombre_completo', 'Ana María López')
                ->where('ficha.fecha_nacimiento', '2012-05-15')
                ->where('ficha.telefonos_emergencia', ['999888777', '988777666'])
            );
    }

    public function test_does_not_expose_sensitive_child_data(): void
    {
        $hijo = Hijo::factory()->create([
            'doc_numero' => '87654321',
            'informacion_adicional' => 'Dato sensible',
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $response = $this->get(route('ficha-publica.show', ['token' => $pulsera->token]));

        $response->assertOk();
        $content = $response->getContent();

        $this->assertStringNotContainsString('87654321', $content);
        $this->assertStringNotContainsString('Dato sensible', $content);
    }

    public function test_shows_unavailable_message_when_bracelet_is_not_assigned(): void
    {
        $pulsera = PulseraNfc::factory()->create();

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/Show')
                ->where('disponible', false)
                ->where('motivo', 'Esta pulsera aún no está asignada a un participante.')
            );
    }

    public function test_shows_unavailable_message_when_bracelet_is_blocked(): void
    {
        $hijo = Hijo::factory()->create();

        $pulsera = PulseraNfc::factory()->create([
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_BLOQUEADA,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/Show')
                ->where('disponible', false)
                ->where('motivo', 'Esta pulsera se encuentra bloqueada.')
            );
    }

    public function test_pulsera_model_exposes_public_url(): void
    {
        $pulsera = PulseraNfc::factory()->create();

        $this->assertSame(
            route('ficha-publica.show', ['token' => $pulsera->token]),
            $pulsera->url_publica
        );
    }
}
