<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Models\NfcEventGroup;
use App\Models\Paquete;
use App\Models\User;
use App\Services\GeolocalizacionRedisService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MisViajesTest extends TestCase
{
    use RefreshDatabase;

    public function test_document_download_route_is_registered(): void
    {
        $this->assertTrue(Route::has('mis-viajes.documentos.descargar'));
    }

    public function test_parent_can_open_mis_viajes_when_group_has_documents(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/itinerario.pdf', '%PDF-1.4');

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
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
            'documentos_links' => [
                [
                    'titulo' => 'Itinerario',
                    'path' => 'documentos/grupos/itinerario.pdf',
                    'nombre_original' => 'itinerario.pdf',
                    'icono' => 'FileText',
                ],
            ],
        ]);

        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($padre)
            ->get(route('mis-viajes.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('MisViajes')
                ->has('viajes', 1)
                ->where(
                    'viajes.0.documentos_links.0.download_url',
                    route('mis-viajes.documentos.descargar', [
                        'grupo' => $grupo->id,
                        'documento' => 0,
                    ])
                )
            );
    }

    public function test_muestra_itinerario_del_estudiante_seleccionado(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $primero = Hijo::factory()->for($padre)->create();
        $segundo = Hijo::factory()->for($padre)->create();
        $paquete = Paquete::create(['nombre' => 'Viaje Cartagena', 'destino' => 'Cartagena', 'activo' => true]);
        $grupoEventos = NfcEventGroup::create(['name' => 'Día 1', 'sort_order' => 1]);
        $modo = NfcMode::create([
            'event_group_id' => $grupoEventos->id,
            'name' => 'Actividad del viaje',
            'message' => '{hijo}',
            'type' => 'custom',
            'color' => 'green',
            'visibility' => 'child',
            'sort_order' => 1,
        ]);

        foreach ([$primero, $segundo] as $index => $hijo) {
            $grupo = Grupo::create([
                'paquete_id' => $paquete->id,
                'nombre' => 'Grupo '.($index + 1),
                'fecha_inicio' => now()->addWeek()->toDateString(),
                'fecha_fin' => now()->addWeeks(2)->toDateString(),
                'activo' => true,
            ]);
            Inscripcion::create([
                'hijo_id' => $hijo->id,
                'paquete_id' => $paquete->id,
                'grupo_id' => $grupo->id,
                'usuario_id' => $padre->id,
            ]);
            NfcModeScan::create([
                'nfc_mode_id' => $modo->id,
                'hijo_id' => $hijo->id,
                'grupo_id' => $grupo->id,
                'visibility' => 'child',
                'checkpoint_name' => 'Actividad del hijo '.($index + 1),
                'status' => NfcModeScan::STATUS_RECORDED,
            ]);
        }

        $this->actingAs($padre)
            ->get(route('mis-viajes.index', ['hijo' => $segundo->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('MisViajes')
                ->where('estudiante.id', $segundo->id)
                ->has('viajes', 1)
                ->where('viajes.0.itinerario.0.description', 'Actividad del hijo 2')
                ->where('viajes.0.itinerario.0.status', 'completed')
                ->where('viajes.0.itinerario.0.event_group_name', 'Día 1')
                ->where('viajes.0.itinerario.0.event_group_id', $grupoEventos->id)
            );
    }

    public function test_parent_can_download_uploaded_document(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/itinerario.pdf', '%PDF-1.4 test');

        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();
        $grupo = $this->grupoConDocumento($padre, $hijo);

        $this->actingAs($padre)
            ->get(route('mis-viajes.documentos.descargar', [
                'grupo' => $grupo->id,
                'documento' => 0,
            ]))
            ->assertOk()
            ->assertDownload('itinerario.pdf');
    }

    public function test_parent_cannot_download_another_groups_document(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/itinerario.pdf', '%PDF-1.4 test');

        $padre = User::factory()->create(['rol' => 1]);
        $otroPadre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($otroPadre)->create();
        $grupo = $this->grupoConDocumento($otroPadre, $hijo);

        $this->actingAs($padre)
            ->get(route('mis-viajes.documentos.descargar', [
                'grupo' => $grupo->id,
                'documento' => 0,
            ]))
            ->assertForbidden();
    }

    public function test_parent_cannot_open_another_groups_show(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $otroPaquete = Paquete::create([
            'nombre' => 'Viaje Arequipa',
            'destino' => 'Arequipa',
            'activo' => true,
        ]);
        $otroGrupo = Grupo::create([
            'paquete_id' => $otroPaquete->id,
            'nombre' => 'Grupo B',
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
        ]);

        $this->actingAs($padre)
            ->get(route('mis-viajes.show', $otroGrupo))
            ->assertForbidden();
    }

    public function test_parent_show_redirects_to_mis_viajes_index(): void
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
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
        ]);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $padre->id,
        ]);

        $this->actingAs($padre)
            ->get(route('mis-viajes.show', $grupo))
            ->assertRedirect(route('mis-viajes.index'));
    }

    public function test_parent_cannot_simulate_child_location(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();

        $this->actingAs($padre)
            ->postJson(route('web.hijo.location.simulate', $hijo), [
                'latitude' => -12.0464,
                'longitude' => -77.0428,
            ])
            ->assertForbidden();
    }

    public function test_last_location_prefers_redis_over_trazabilidad(): void
    {
        $padre = User::factory()->create(['rol' => 1]);
        $hijo = Hijo::factory()->for($padre)->create();

        $this->mock(GeolocalizacionRedisService::class, function ($mock) use ($hijo) {
            $mock->shouldReceive('getLocation')
                ->once()
                ->with($hijo->id)
                ->andReturn([
                    'latitud' => -12.0464,
                    'longitud' => -77.0428,
                    'timestamp' => now()->toISOString(),
                ]);
        });

        $this->actingAs($padre)
            ->getJson(route('web.hijo.location.last', $hijo))
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('location.latitude', -12.0464);
    }

    private function grupoConDocumento(User $padre, Hijo $hijo): Grupo
    {
        $paquete = Paquete::create([
            'nombre' => 'Viaje Cusco',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo A',
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
            'documentos_links' => [
                [
                    'titulo' => 'Itinerario',
                    'path' => 'documentos/grupos/itinerario.pdf',
                    'nombre_original' => 'itinerario.pdf',
                    'icono' => 'FileText',
                ],
            ],
        ]);

        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $padre->id,
        ]);

        return $grupo;
    }
}
