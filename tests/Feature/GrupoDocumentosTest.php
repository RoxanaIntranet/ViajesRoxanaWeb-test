<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GrupoDocumentosTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_puede_crear_grupo_subiendo_pdf(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $paquete = $this->paquete();

        $this->actingAs($admin)
            ->post(route('grupos.store'), $this->payload($paquete, [
                'documentos_links' => [
                    [
                        'titulo' => 'Itinerario',
                        'icono' => 'FileText',
                        'archivo' => UploadedFile::fake()->create('itinerario.pdf', 120, 'application/pdf'),
                    ],
                ],
            ]))
            ->assertRedirect(route('grupos.index'));

        $grupo = Grupo::query()->first();
        $this->assertNotNull($grupo);
        $this->assertSame('Itinerario', $grupo->documentos_links[0]['titulo']);
        $this->assertSame('itinerario.pdf', $grupo->documentos_links[0]['nombre_original']);
        $this->assertTrue(Storage::disk('local')->exists($grupo->documentos_links[0]['path']));
    }

    public function test_no_acepta_documento_que_no_es_pdf(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $paquete = $this->paquete();

        $this->actingAs($admin)
            ->from(route('grupos.create'))
            ->post(route('grupos.store'), $this->payload($paquete, [
                'documentos_links' => [
                    [
                        'titulo' => 'Foto',
                        'icono' => 'FileText',
                        'archivo' => UploadedFile::fake()->image('foto.jpg'),
                    ],
                ],
            ]))
            ->assertSessionHasErrors('documentos_links.0.archivo');

        $this->assertDatabaseCount('grupos', 0);
    }

    public function test_admin_puede_conservar_pdf_al_editar_sin_resubirlo(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/itinerario.pdf', '%PDF-1.4');

        $admin = $this->admin();
        $grupo = $this->grupoConDocumento();

        $this->actingAs($admin)
            ->post(route('grupos.update', $grupo), $this->payload($grupo->paquete, [
                '_method' => 'put',
                'nombre' => 'Grupo actualizado',
                'documentos_links' => [
                    [
                        'titulo' => 'Itinerario actualizado',
                        'icono' => 'Plane',
                        'path' => 'documentos/grupos/itinerario.pdf',
                    ],
                ],
            ]))
            ->assertRedirect(route('grupos.index'));

        $grupo->refresh();
        $this->assertSame('Grupo actualizado', $grupo->nombre);
        $this->assertSame('Itinerario actualizado', $grupo->documentos_links[0]['titulo']);
        $this->assertSame('documentos/grupos/itinerario.pdf', $grupo->documentos_links[0]['path']);
        $this->assertTrue(Storage::disk('local')->exists('documentos/grupos/itinerario.pdf'));
    }

    public function test_admin_puede_reemplazar_pdf_y_borra_el_anterior(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/itinerario.pdf', '%PDF-1.4');

        $admin = $this->admin();
        $grupo = $this->grupoConDocumento();

        $this->actingAs($admin)
            ->post(route('grupos.update', $grupo), $this->payload($grupo->paquete, [
                '_method' => 'put',
                'documentos_links' => [
                    [
                        'titulo' => 'Itinerario',
                        'icono' => 'FileText',
                        'path' => 'documentos/grupos/itinerario.pdf',
                        'archivo' => UploadedFile::fake()->create('nuevo.pdf', 80, 'application/pdf'),
                    ],
                ],
            ]))
            ->assertRedirect(route('grupos.index'));

        $grupo->refresh();
        $this->assertFalse(Storage::disk('local')->exists('documentos/grupos/itinerario.pdf'));
        $this->assertTrue(Storage::disk('local')->exists($grupo->documentos_links[0]['path']));
        $this->assertSame('nuevo.pdf', $grupo->documentos_links[0]['nombre_original']);
    }

    public function test_no_reutiliza_un_path_ajeno_al_grupo(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documentos/grupos/ajeno.pdf', '%PDF-1.4');

        $admin = $this->admin();
        $grupo = $this->grupoConDocumento();

        $this->actingAs($admin)
            ->from(route('grupos.edit', $grupo))
            ->post(route('grupos.update', $grupo), $this->payload($grupo->paquete, [
                '_method' => 'put',
                'documentos_links' => [
                    [
                        'titulo' => 'Ajeno',
                        'icono' => 'FileText',
                        'path' => 'documentos/grupos/ajeno.pdf',
                    ],
                ],
            ]))
            ->assertSessionHasErrors('documentos_links.0.archivo');
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    private function paquete(): Paquete
    {
        return Paquete::create([
            'nombre' => 'Paquete escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);
    }

    private function grupoConDocumento(): Grupo
    {
        return Grupo::create([
            'paquete_id' => $this->paquete()->id,
            'nombre' => 'Grupo escolar',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => 20,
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
    }

    private function payload(Paquete $paquete, array $overrides = []): array
    {
        $payload = [
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo escolar',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => 20,
            'activo' => true,
            'ver_fichas' => true,
            'tipo_viaje' => Grupo::TIPO_VIAJE_PROMOCION,
        ];

        if (! array_key_exists('_method', $overrides)) {
            $payload['imagen'] = UploadedFile::fake()->image('grupo.jpg');
        }

        return array_merge($payload, $overrides);
    }
}
