<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Paquete;
use App\Models\Trazabilidad;
use App\Models\User;
use App\Services\GeolocalizacionRedisService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HijoLocationTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_without_trazabilidad_gets_friendly_empty_response(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->mock(GeolocalizacionRedisService::class, function ($mock) {
            $mock->shouldReceive('getLocation')->andReturn(null);
        });

        $this->actingAs($padre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertOk()
            ->assertJson([
                'success' => true,
                'location' => null,
                'message' => 'Ubicación aún no registrada',
            ]);
    }

    public function test_parent_sees_latest_trazabilidad_coordinates_and_message(): void
    {
        [$padre, $hijo, $paquete, $grupo] = $this->padreConHijo();

        Trazabilidad::create([
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'hijo_id' => $hijo->id,
            'descripcion' => 'Llegamos al hotel',
            'latitud' => '-13.1631',
            'longitud' => '-72.5450',
        ]);

        $this->mock(GeolocalizacionRedisService::class, function ($mock) {
            $mock->shouldReceive('getLocation')->never();
        });

        $this->actingAs($padre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('location.latitude', -13.1631)
            ->assertJsonPath('location.longitude', -72.5450)
            ->assertJsonPath('location.descripcion', 'Llegamos al hotel');
    }

    public function test_trazabilidad_is_not_hidden_by_redis_live_gps(): void
    {
        [$padre, $hijo, $paquete, $grupo] = $this->padreConHijo();

        Trazabilidad::create([
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'hijo_id' => $hijo->id,
            'descripcion' => 'En el bus',
            'latitud' => '-12.0464',
            'longitud' => '-77.0428',
        ]);

        $this->mock(GeolocalizacionRedisService::class, function ($mock) use ($hijo) {
            $mock->shouldReceive('getLocation')
                ->with($hijo->id)
                ->andReturn([
                    'latitud' => -16.4090,
                    'longitud' => -71.5375,
                    'timestamp' => now()->toISOString(),
                ]);
        });

        $this->actingAs($padre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertOk()
            ->assertJsonPath('location.latitude', -12.0464)
            ->assertJsonPath('location.longitude', -77.0428)
            ->assertJsonPath('location.descripcion', 'En el bus');
    }

    public function test_redis_outage_does_not_return_http_500(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->mock(GeolocalizacionRedisService::class, function ($mock) {
            $mock->shouldReceive('getLocation')->andThrow(new \RuntimeException('Redis down'));
        });

        $this->actingAs($padre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertOk()
            ->assertJson([
                'success' => true,
                'location' => null,
                'message' => 'Ubicación aún no registrada',
            ]);
    }

    public function test_other_parent_cannot_view_location(): void
    {
        [, $hijo] = $this->padreConHijo();
        $otroPadre = User::factory()->create(['rol' => 1]);

        $this->actingAs($otroPadre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertForbidden();
    }

    /**
     * @return array{0: User, 1: Hijo, 2: Paquete, 3: Grupo}
     */
    private function padreConHijo(): array
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();

        $paquete = Paquete::create([
            'nombre' => 'Viaje Cusco',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo A',
            'fecha_inicio' => now()->subDay()->toDateString(),
            'fecha_fin' => now()->addDay()->toDateString(),
            'activo' => true,
        ]);

        return [$padre, $hijo, $paquete, $grupo];
    }
}
