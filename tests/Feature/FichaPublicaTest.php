<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Hijo;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class FichaPublicaTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->ensureSchema();
    }

    private function ensureSchema(): void
    {
        if (! Schema::hasTable('pulseras_nfc')) {
            $paths = [
                'database/migrations/0001_01_01_000000_create_users_table.php',
                'database/migrations/2025_08_20_222336_create_hijos_table.php',
                'database/migrations/2025_09_15_120000_add_password_hijo_to_hijos_table.php',
                'database/migrations/2025_10_04_003239_add_ver_fichas_to_hijos_table.php',
                'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
                'database/migrations/2026_08_18_000000_create_contactos_emergencia_table.php',
            ];

            foreach ($paths as $path) {
                Artisan::call('migrate', ['--path' => $path, '--force' => true]);
            }
        }

        // Tablas mínimas usadas por el eager load de la ficha pública.
        if (! Schema::hasTable('inscripciones')) {
            Schema::create('inscripciones', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->unsignedBigInteger('grupo_id')->nullable();
                $table->unsignedBigInteger('subgrupo_id')->nullable();
                $table->unsignedBigInteger('paquete_id')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('salud_fichas')) {
            Schema::create('salud_fichas', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->unsignedBigInteger('package_id')->nullable();
                $table->string('grupo_sanguineo')->nullable();
                $table->string('factor_rh')->nullable();
                $table->json('tratamientos_actuales')->nullable();
                $table->json('enfermedades_preexistentes')->nullable();
                $table->json('alergias_medicas')->nullable();
                $table->json('vacunas_recibidas')->nullable();
                $table->json('seguros_medicos')->nullable();
                $table->text('informacion_adicional')->nullable();
                $table->json('archivos_adjuntos')->nullable();
                $table->timestamps();
            });
        }
    }

    public function test_returns_404_for_unknown_token(): void
    {
        $this->get(route('ficha-publica.show', ['token' => str_repeat('A', 32)]))
            ->assertNotFound();
    }

    public function test_guest_sees_basic_child_info_without_medical_data(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Ana María López',
            'fecha_nacimiento' => '2012-05-15',
            'nums_emergencia' => ['999888777', '988777666'],
            'doc_numero' => '12345678',
        ]);

        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'O',
            'factor_rh' => '+',
            'alergias_medicas' => [
                ['alergia' => 'Penicilina', 'medicamento_control' => '', 'frecuencia' => '', 'administrador' => '', 'observaciones' => ''],
            ],
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('disponible', true)
                ->where('autenticado', false)
                ->where('ficha.nombre_completo', 'Ana María López')
                ->where('ficha.fecha_nacimiento', '2012-05-15')
                ->where('ficha.telefonos_emergencia', ['999888777', '988777666'])
                ->where('ficha.salud', null)
            );
    }

    public function test_authenticated_user_sees_medical_emergency_data(): void
    {
        $user = User::factory()->create();

        $hijo = Hijo::factory()->create([
            'nombres' => 'Ana María López',
        ]);

        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'A',
            'factor_rh' => '-',
            'alergias_medicas' => [
                ['alergia' => 'Penicilina', 'medicamento_control' => '', 'frecuencia' => '', 'administrador' => '', 'observaciones' => ''],
            ],
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $this->actingAs($user)
            ->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('disponible', true)
                ->where('autenticado', true)
                ->where('ficha.nombre_completo', 'Ana María López')
                ->where('ficha.salud.tipo_sangre', 'A-')
                ->where('ficha.salud.detalle_alergia', 'Penicilina')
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

    public function test_guest_does_not_receive_medical_payload_in_html(): void
    {
        $hijo = Hijo::factory()->create();

        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'B',
            'factor_rh' => '+',
            'alergias_medicas' => [
                ['alergia' => 'MariscosSecretos', 'medicamento_control' => '', 'frecuencia' => '', 'administrador' => '', 'observaciones' => ''],
            ],
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $content = $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->getContent();

        $this->assertStringNotContainsString('MariscosSecretos', $content);
        $this->assertStringNotContainsString('"tipo_sangre":"B+"', $content);
    }

    public function test_shows_unavailable_message_when_bracelet_is_not_assigned(): void
    {
        $pulsera = PulseraNfc::factory()->create();

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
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
                ->component('FichaPublicaNfc/ShowAlumno')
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

    public function test_staff_whatsapp_is_queued_instead_of_calling_json_pe(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $telefonoPadre = '51'.random_int(900000000, 999999999);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'name' => 'Rosa Quispe',
            'phone' => $telefonoPadre,
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana López',
            'genero' => 'femenino',
            'nums_emergencia' => [],
        ]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);

        $this->actingAs($admin)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), [
                'mensaje' => 'Ya estamos a bordo',
                'url_mapa' => 'https://maps.app.goo.gl/test',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Se ha enviado WhatsApp a 1 destinatario(s).');

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) use ($hijo, $padre, $telefonoPadre) {
            return $job->hijoId === $hijo->id
                && $job->userId === $padre->id
                && $job->telefono === $telefonoPadre
                && $job->mensajeCorto === 'Ya estamos a bordo'
                && $job->contexto === 'ficha-publica-nfc'
                && str_contains($job->mensajeWhatsApp, 'Su hija *Ana López*')
                && str_contains($job->mensajeWhatsApp, 'https://maps.app.goo.gl/test')
                && str_contains($job->mensajeWhatsApp, 'SEGUIR EL RECORRIDO');
        });
    }

    public function test_staff_comunicado_without_template_is_sent_as_written(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'name' => 'Rosa Quispe',
            'phone' => '51'.random_int(900000000, 999999999),
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana López',
            'nums_emergencia' => [],
        ]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);

        $this->actingAs($admin)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), [
                'mensaje' => 'Estimados padres, mañana salimos a las 6 am.',
                'usar_plantilla' => false,
            ])
            ->assertOk();

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) {
            return $job->mensajeWhatsApp === 'Estimados padres, mañana salimos a las 6 am.';
        });
    }

    public function test_staff_whatsapp_with_placeholders_is_sent_as_written(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'name' => 'Rosa Quispe',
            'phone' => '51'.random_int(900000000, 999999999),
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana López',
            'nums_emergencia' => [],
        ]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);

        $this->actingAs($admin)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), [
                'mensaje' => 'Hola {padre}, {hijo} llegó al colegio.',
            ])
            ->assertOk();

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) {
            return $job->mensajeWhatsApp === 'Hola Rosa, Ana López llegó al colegio.'
                && $job->contexto === 'ficha-publica-nfc';
        });
    }

    public function test_staff_whatsapp_with_map_placeholder_requires_the_link(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51'.random_int(900000000, 999999999),
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nums_emergencia' => []]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);

        $this->actingAs($admin)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), [
                'mensaje' => 'Ubicación: {mapa}',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('url_mapa');
    }

    public function test_doctor_can_queue_whatsapp_and_parent_cannot(): void
    {
        Bus::fake();

        $doctor = User::factory()->create(['rol' => User::ROL_DOCTOR, 'is_admin' => false, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51'.random_int(900000000, 999999999),
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nums_emergencia' => []]);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);
        $payload = [
            'mensaje' => 'Ya estamos a bordo',
            'url_mapa' => 'https://maps.app.goo.gl/test',
        ];

        $this->actingAs($doctor)
            ->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('puede_enviar_whatsapp', true));

        $this->actingAs($doctor)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), $payload)
            ->assertOk();

        $this->actingAs($padre)
            ->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('puede_enviar_whatsapp', false));

        $this->actingAs($padre)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), $payload)
            ->assertForbidden();
    }

    public function test_guest_whatsapp_route_is_throttled_after_five_attempts(): void
    {
        $token = str_repeat('A', 32);
        $payload = [
            'mensaje' => 'Ya estamos a bordo',
            'url_mapa' => 'https://maps.app.goo.gl/test',
        ];

        for ($i = 0; $i < 5; $i++) {
            $response = $this->postJson(route('ficha-publica.whatsapp', $token), $payload);
            $this->assertNotSame(429, $response->status());
        }

        $blocked = $this->postJson(route('ficha-publica.whatsapp', $token), $payload);
        $blocked->assertStatus(429);
        $this->assertStringContainsString('Demasiados mensajes seguidos', (string) $blocked->json('message'));

        Cache::flush();
    }

    public function test_authenticated_staff_is_not_throttled_after_five_whatsapp_attempts(): void
    {
        $user = User::factory()->create(['is_admin' => true]);
        $token = str_repeat('B', 32);
        $payload = [
            'mensaje' => 'Ya estamos a bordo',
            'url_mapa' => 'https://maps.app.goo.gl/test',
        ];

        for ($i = 0; $i < 6; $i++) {
            $response = $this->actingAs($user)
                ->postJson(route('ficha-publica.whatsapp', $token), $payload);
            $this->assertNotSame(429, $response->status());
        }
    }
}
