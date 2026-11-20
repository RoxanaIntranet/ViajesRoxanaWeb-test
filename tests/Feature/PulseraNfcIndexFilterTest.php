<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use ZipArchive;

class PulseraNfcIndexFilterTest extends TestCase
{
    use RefreshDatabase;

    public function test_index_filters_by_destination_group_and_subgroup(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $padre = User::factory()->create();

        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $grupo = $this->grupo($paquete, 'Promoción Norte');
        $otroGrupo = $this->grupo($paquete, 'Promoción Sur');
        $bus1 = $this->subgrupo($grupo, 'Bus 1');
        $bus2 = $this->subgrupo($grupo, 'Bus 2');

        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana Norte']);
        $this->inscripcion($hijo, $padre, $paquete, $grupo, $bus1);

        $pulseraAlumno = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $pulseraMaleta = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $equipaje = Equipaje::factory()->create(['hijo_id' => $hijo->id]);
        $pulseraSoloEquipaje = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => null,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $hijoOtroBus = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Luis Bus 2']);
        $this->inscripcion($hijoOtroBus, $padre, $paquete, $grupo, $bus2);
        PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijoOtroBus->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $hijoSur = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Mia Sur']);
        $this->inscripcion($hijoSur, $padre, $paquete, $otroGrupo, null);
        PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijoSur->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $participante = Participante::create([
            'grupo_id' => $grupo->id,
            'paquete_id' => $paquete->id,
            'subgrupo_id' => $bus1->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => '70111222',
            'nombres' => 'Pedro Pendiente',
            'estado' => Participante::ESTADO_PENDIENTE,
        ]);
        $pulseraPendiente = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'participante_id' => $participante->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', [
                'tipo' => PulseraNfc::TIPO_MALETA,
                'grupo_id' => $grupo->id,
            ]))
            ->assertOk()
            ->assertInertia(function ($page) use ($pulseraMaleta, $pulseraSoloEquipaje, $grupo) {
                $ids = collect($page->toArray()['props']['pulseras']['data'])->pluck('id')->sort()->values()->all();
                $esperados = collect([$pulseraMaleta->id, $pulseraSoloEquipaje->id])->sort()->values()->all();

                $this->assertSame($esperados, $ids);

                return $page
                    ->component('PulseraNfc/Index')
                    ->where('filters.tipo', (string) PulseraNfc::TIPO_MALETA)
                    ->where('filters.grupo_id', (string) $grupo->id)
                    ->has('subgrupos', 2);
            });

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', [
                'grupo_id' => $grupo->id,
                'subgrupo_id' => $bus1->id,
            ]))
            ->assertOk()
            ->assertInertia(function ($page) use ($pulseraAlumno, $pulseraMaleta, $pulseraSoloEquipaje, $pulseraPendiente) {
                $rows = collect($page->toArray()['props']['pulseras']['data']);
                $ids = $rows->pluck('id')->sort()->values()->all();
                $esperados = collect([
                    $pulseraAlumno->id,
                    $pulseraMaleta->id,
                    $pulseraSoloEquipaje->id,
                    $pulseraPendiente->id,
                ])->sort()->values()->all();

                $this->assertSame($esperados, $ids);

                $alumno = $rows->firstWhere('id', $pulseraAlumno->id);
                $this->assertSame('Promoción Norte', $alumno['hijo']['inscripciones'][0]['grupo']['nombre']);
                $this->assertSame('Bus 1', $alumno['hijo']['inscripciones'][0]['subgrupo']['nombre']);

                $pendiente = $rows->firstWhere('id', $pulseraPendiente->id);
                $this->assertSame('Promoción Norte', $pendiente['participante']['grupo']['nombre']);
                $this->assertSame('Bus 1', $pendiente['participante']['subgrupo']['nombre']);

                $maleta = $rows->firstWhere('id', $pulseraSoloEquipaje->id);
                $this->assertSame('Bus 1', $maleta['equipaje']['hijo']['inscripciones'][0]['subgrupo']['nombre']);

                return $page->component('PulseraNfc/Index');
            });
    }

    public function test_index_search_matches_luggage_weight_without_undefined_needle(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $padre = User::factory()->create();
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Ana Norte',
            'doc_numero' => '70111222',
        ]);

        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'peso_kg' => 23,
            'num_etiqueta' => 'BOD023',
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => $equipaje->id,
            'nombre' => 'Correa',
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'nombre' => 'Otra ficha',
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', ['search' => '23']))
            ->assertOk()
            ->assertInertia(function ($page) use ($pulsera) {
                $ids = collect($page->toArray()['props']['pulseras']['data'])->pluck('id');
                $this->assertTrue($ids->contains($pulsera->id));

                return $page->component('PulseraNfc/Index');
            });

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', ['search' => 'Ana Norte']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PulseraNfc/Index')
                ->has('pulseras.data', 1)
                ->where('pulseras.data.0.id', $pulsera->id));
    }

    public function test_export_downloads_every_filtered_row_as_xlsx(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $padre = User::factory()->create(['name' => 'Rosa Quispe']);
        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);
        $grupo = $this->grupo($paquete, 'Promoción Norte');
        $otroGrupo = $this->grupo($paquete, 'Promoción Sur');
        $bus = $this->subgrupo($grupo, 'Bus 1');

        $tokens = [];

        for ($i = 0; $i < 11; $i++) {
            $hijo = Hijo::factory()->for($padre, 'user')->create([
                'nombres' => 'Ana Norte '.$i,
                'doc_numero' => sprintf('70%06d', $i),
            ]);
            $this->inscripcion($hijo, $padre, $paquete, $grupo, $bus);
            $tokens[] = PulseraNfc::factory()->create([
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => $hijo->id,
                'estado' => PulseraNfc::ESTADO_ASIGNADA,
            ])->token;
        }

        $hijoSur = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Mia Sur']);
        $this->inscripcion($hijoSur, $padre, $paquete, $otroGrupo, null);
        $excluida = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijoSur->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs(User::factory()->create(['is_admin' => false]))
            ->get(route('Fichas-nfc.export', ['grupo_id' => $grupo->id]))
            ->assertForbidden();

        $response = $this->actingAs($admin)
            ->get(route('Fichas-nfc.export', [
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'grupo_id' => $grupo->id,
                'subgrupo_id' => $bus->id,
            ]));

        $response->assertOk();
        $response->assertDownload('fichas-nfc-'.now()->format('Y-m-d').'.xlsx');

        $sheet = $this->xlsxSheet($response->baseResponse->getFile()->getPathname());

        $this->assertSame(12, substr_count($sheet, '<row '));
        $this->assertStringContainsString('Destinatario', $sheet);
        $this->assertStringContainsString('D.Identidad', $sheet);
        $this->assertStringContainsString('Link de pulsera', $sheet);
        $this->assertStringContainsString('Ana Norte 0', $sheet);
        $this->assertStringContainsString('70000000', $sheet);
        $this->assertStringContainsString('Promoción Norte', $sheet);
        $this->assertStringContainsString('Bus 1', $sheet);
        $this->assertStringContainsString('<v>1</v>', $sheet);
        $this->assertStringContainsString('<v>11</v>', $sheet);
        $this->assertStringNotContainsString('Rosa Quispe', $sheet);

        foreach ($tokens as $token) {
            $this->assertStringContainsString($token, $sheet);
            $this->assertStringContainsString(
                route('ficha-publica.show', ['token' => $token]),
                $sheet
            );
        }

        $this->assertStringNotContainsString($excluida->token, $sheet);
        $this->assertStringNotContainsString('Promoción Sur', $sheet);
    }

    private function xlsxSheet(string $path): string
    {
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($path) === true);
        $sheet = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();

        $this->assertIsString($sheet);

        return $sheet;
    }

    private function grupo(Paquete $paquete, string $nombre): Grupo
    {
        return Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => $nombre,
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => 20,
            'activo' => true,
        ]);
    }

    private function subgrupo(Grupo $grupo, string $nombre): Subgrupo
    {
        return Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => $nombre,
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => 10,
            'activo' => true,
        ]);
    }

    private function inscripcion(
        Hijo $hijo,
        User $padre,
        Paquete $paquete,
        Grupo $grupo,
        ?Subgrupo $subgrupo
    ): void {
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo?->id,
            'usuario_id' => $padre->id,
        ]);
    }
}
