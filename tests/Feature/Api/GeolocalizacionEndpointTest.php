<?php

namespace Tests\Feature\Api;

use App\Models\Hijo;
use App\Models\Paquete;
use App\Models\User;
use App\Services\GeolocalizacionRedisService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class GeolocalizacionEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_post_geolocalizacion_endpoint_creates_record_and_returns_201(): void
    {
        $user = User::factory()->create();

        $hijo = Hijo::create([
            'user_id' => $user->id,
            'nombres' => 'Juan Perez',
            'doc_tipo' => 'DNI',
            'doc_numero' => '12345678',
        ]);

        $paquete = Paquete::create([
            'nombre' => 'Paquete A',
            'destino' => 'Cusco',
            'descripcion' => 'Prueba',
            'activo' => true,
        ]);

        $this->mock(GeolocalizacionRedisService::class, function ($mock) use ($hijo, $paquete) {
            $mock->shouldReceive('storeLocation')
                ->once()
                ->with($hijo->id, -12.0464, -77.0428, $paquete->id)
                ->andReturn([
                    'hijo_id' => $hijo->id,
                    'paquete_id' => $paquete->id,
                    'latitud' => -12.0464,
                    'longitud' => -77.0428,
                    'timestamp' => now()->toISOString(),
                    'unix_timestamp' => time(),
                ]);
        });

        $payload = [
            'paquete_id' => $paquete->id,
            'hijo_id' => $hijo->doc_numero,
            'latitud' => -12.0464,
            'longitud' => -77.0428,
        ];

        $response = $this->actingAs($user)->postJson('/api/v1/endpoint/geolocalizacion', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'message' => 'Location saved successfully in Redis',
                'data' => [
                    'hijo_id' => $hijo->id,
                    'doc_numero' => $hijo->doc_numero,
                    'paquete_id' => $paquete->id,
                    'stored_in' => 'redis',
                ],
            ]);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
