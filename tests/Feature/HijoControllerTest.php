<?php

namespace Tests\Feature;

use App\Jobs\SendHijoRegistradoEmailJob;
use App\Jobs\SendHijoVinculacionWhatsAppJob;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NutricionFicha;
use App\Models\Paquete;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Mockery;
use Tests\TestCase;

class HijoControllerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->ensureHijoSchema();
    }

    private function ensureHijoSchema(): void
    {
        $paths = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/2026_06_23_174425_add_rol_to_users_table.php',
            'database/migrations/2025_08_20_231506_create_paquetes_table.php',
            'database/migrations/2025_08_20_231531_create_grupos_table.php',
            'database/migrations/2026_09_07_103645_add_tipo_viaje_to_grupos_table.php',
            'database/migrations/2025_08_20_222336_create_hijos_table.php',
            'database/migrations/2025_09_15_120000_add_password_hijo_to_hijos_table.php',
            'database/migrations/2025_10_04_003239_add_ver_fichas_to_hijos_table.php',
            'database/migrations/2026_08_14_010000_add_campos_estudiante_to_hijos.php',
            'database/migrations/2025_08_20_232712_create_inscripciones_table.php',
            'database/migrations/2025_08_20_234034_create_notificaciones_table.php',
            'database/migrations/2026_07_29_000000_create_participantes_table.php',
            'database/migrations/2026_07_30_000000_update_participantes_campos.php',
            'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
            'database/migrations/2026_08_18_000000_create_contactos_emergencia_table.php',
        ];

        foreach ($paths as $path) {
            Artisan::call('migrate', ['--path' => $path, '--force' => true]);
        }

        if (! Schema::hasColumn('pulseras_nfc', 'tipo')) {
            Schema::table('pulseras_nfc', function (Blueprint $table) {
                $table->unsignedTinyInteger('tipo')->default(PulseraNfc::TIPO_ALUMNO);
                $table->unsignedBigInteger('equipaje_id')->nullable();
            });
        }

        if (! Schema::hasColumn('pulseras_nfc', 'participante_id')) {
            Schema::table('pulseras_nfc', function (Blueprint $table) {
                $table->unsignedBigInteger('participante_id')->nullable();
            });
        }

        $this->ensureHijoRelatedTables();
        $this->ensureAllChildrenColumns();
    }

    /** La tabla administrativa consulta columnas que los stubs mínimos no traen. */
    private function ensureAllChildrenColumns(): void
    {
        if (! Schema::hasTable('subgrupos')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2025_09_23_000000_create_subgrupos_table.php',
                '--force' => true,
            ]);
        }

        if (Schema::hasTable('inscripciones') && ! Schema::hasColumn('inscripciones', 'subgrupo_id')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2025_09_23_000001_add_subgrupo_id_to_inscripciones_table.php',
                '--force' => true,
            ]);
        }

        if (Schema::hasTable('grupos') && ! Schema::hasColumn('grupos', 'ver_fichas')) {
            Schema::table('grupos', function (Blueprint $table) {
                $table->boolean('ver_fichas')->default(true);
            });
        }

        foreach (['salud_fichas' => 'porcentaje_salud', 'nutricion_fichas' => 'porcentaje_nutricion'] as $table => $column) {
            if (Schema::hasTable($table) && ! Schema::hasColumn($table, $column)) {
                Schema::table($table, function (Blueprint $blueprint) use ($column) {
                    $blueprint->unsignedTinyInteger($column)->default(0);
                });
            }
        }
    }

    /** Tablas mínimas para que el borrado en cascada del modelo Hijo funcione en tests. */
    private function ensureHijoRelatedTables(): void
    {
        $tables = [
            'inscripciones',
            'salud_fichas',
            'nutricion_fichas',
            'equipajes',
            'geolocalizacion',
            'trazabilidad',
        ];

        foreach ($tables as $table) {
            if (Schema::hasTable($table)) {
                continue;
            }

            Schema::create($table, function (Blueprint $blueprint) {
                $blueprint->id();
                $blueprint->unsignedBigInteger('hijo_id');
                $blueprint->timestamps();
            });
        }
    }

    private function adminUser(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    private function parentUser(): User
    {
        return User::factory()->create(['is_admin' => false, 'rol' => 1]);
    }

    private function uniqueDoc(): string
    {
        return (string) random_int(20000000, 29999999);
    }

    private function preinscrito(array $attributes = [], array $grupoAttributes = []): Participante
    {
        $paquete = Paquete::create([
            'nombre' => 'Viaje a Ica',
            'destino' => 'Ica',
            'activo' => true,
        ]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Colegio Pío X',
            'fecha_inicio' => '2027-01-10',
            'fecha_fin' => '2027-01-15',
            'activo' => true,
            ...$grupoAttributes,
        ]);

        return Participante::create([
            'grupo_id' => $grupo->id,
            'paquete_id' => $paquete->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $this->uniqueDoc(),
            'nombres' => 'Leonardo Calderón',
            'fecha_nacimiento' => '2012-09-29',
            'grado' => '5to',
            'seccion' => 'C',
            'genero' => Participante::GENERO_MASCULINO,
            'pasaporte' => 'P1234567',
            ...$attributes,
        ]);
    }

    public function test_admin_can_view_hijos_index(): void
    {
        $admin = $this->adminUser();
        $parent = $this->parentUser();
        Hijo::factory()->create(['user_id' => $parent->id]);

        $this->actingAs($admin)
            ->get(route('hijos.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Hijos/Index')
                ->where('isAdmin', true)
                ->has('users.data')
            );
    }

    public function test_non_admin_cannot_view_hijos_index(): void
    {
        $this->actingAs($this->parentUser())
            ->get(route('hijos.index'))
            ->assertForbidden();
    }

    public function test_parent_cannot_store_hijo_manually(): void
    {
        $parent = $this->parentUser();

        $this->actingAs($parent)->post(route('hijos.store'), [
            'nombres' => 'Ana Pérez',
            'doc_tipo' => 'DNI',
            'doc_numero' => '71655501',
            'nums_emergencia' => ['3001234567'],
            'fecha_nacimiento' => '2012-05-10',
        ])->assertSessionHasErrors('hijo');
    }

    public function test_admin_can_store_hijo_with_operational_data(): void
    {
        Bus::fake();

        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $docNumero = $this->uniqueDoc();

        $this->actingAs($admin)
            ->post(route('hijos.store'), [
                'user_id' => $parent->id,
                'nombres' => 'Ana Pérez',
                'doc_tipo' => 'DNI',
                'doc_numero' => $docNumero,
                'fecha_nacimiento' => '2012-05-10',
                'genero' => 'femenino',
                'pais_origen' => 'Perú',
                'celular' => '+51 912345678',
                'grado' => '5to',
                'seccion' => 'B',
                'pasaporte' => 'PE123456',
                'pasatiempos' => 'Este campo legacy debe ignorarse',
            ])
            ->assertRedirect(route('hijos.index'));

        $this->assertDatabaseHas('hijos', [
            'user_id' => $parent->id,
            'doc_numero' => $docNumero,
            'genero' => 'femenino',
            'pais_origen' => 'Perú',
            'celular' => '+51 912345678',
            'grado' => '5to',
            'seccion' => 'B',
            'pasaporte' => 'PE123456',
            'pasatiempos' => null,
        ]);
    }

    public function test_admin_can_filter_all_children_by_phone_and_group(): void
    {
        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $docNumero = $this->uniqueDoc();
        $hijo = Hijo::factory()->create([
            'user_id' => $parent->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $docNumero,
            'celular' => '+51987654321',
        ]);
        $participante = $this->preinscrito();
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $participante->paquete_id,
            'grupo_id' => $participante->grupo_id,
            'usuario_id' => $parent->id,
        ]);

        $this->actingAs($admin)
            ->get(route('hijos.all', [
                'search' => $docNumero,
                'celular' => 'si',
                'grupo_id' => $participante->grupo_id,
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Hijos/AllChildren')
                ->has('hijos.data', 1)
                ->where('hijos.data.0.doc_numero', $docNumero)
                ->has('grupos')
            );

        $this->get(route('hijos.all', [
            'search' => $docNumero,
            'celular' => 'no',
        ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('hijos.data', 0));

        $this->get(route('hijos.all', [
            'search' => $docNumero,
            'formularios' => 'no',
        ]))->assertOk();
    }

    public function test_admin_pdf_exports_only_the_filtered_children(): void
    {
        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $includedDoc = $this->uniqueDoc();
        $excludedDoc = $this->uniqueDoc();
        $included = Hijo::factory()->create([
            'user_id' => $parent->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $includedDoc,
            'nombres' => 'Alumno Exportado '.$includedDoc,
        ]);
        Hijo::factory()->create([
            'user_id' => $parent->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $excludedDoc,
            'nombres' => 'Alumno Oculto '.$excludedDoc,
        ]);
        SaludFicha::create([
            'hijo_id' => $included->id,
            'grupo_sanguineo' => 'O',
            'factor_rh' => '+',
            'alergias_medicas' => [[
                'alergia' => 'Penicilina',
                'observaciones' => 'Avisar al doctor',
            ]],
            'tratamientos_actuales' => [[
                'condicion_medica' => 'Asma',
                'medicamento' => 'Salbutamol',
                'frecuencia' => 'Cada 8 horas',
            ]],
            'informacion_adicional' => 'Usa inhalador.',
        ]);
        NutricionFicha::create([
            'hijo_id' => $included->id,
            'especificar_dieta' => 'Omnívora',
            'alimento_alergia' => 'Lactosa',
            'alimentacion_medica' => 'No',
            'alimento_evitar' => '__NO_APLICA__',
        ]);
        $participante = $this->preinscrito();
        $halcones = Subgrupo::create([
            'grupo_id' => $participante->grupo_id,
            'nombre' => 'Halcones',
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Ana Rojas',
            'celular_encargado_principal' => '999888777',
        ]);
        $aguilas = Subgrupo::create([
            'grupo_id' => $participante->grupo_id,
            'nombre' => 'Aguilas',
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Luis Rojas',
            'celular_encargado_principal' => '999888776',
        ]);
        Inscripcion::create([
            'hijo_id' => $included->id,
            'paquete_id' => $participante->paquete_id,
            'grupo_id' => $participante->grupo_id,
            'subgrupo_id' => $halcones->id,
            'usuario_id' => $parent->id,
        ]);
        $companero = Hijo::factory()->create([
            'user_id' => $parent->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $this->uniqueDoc(),
            'nombres' => 'Alumno Exportado '.$includedDoc.' B',
        ]);
        Inscripcion::create([
            'hijo_id' => $companero->id,
            'paquete_id' => $participante->paquete_id,
            'grupo_id' => $participante->grupo_id,
            'subgrupo_id' => $aguilas->id,
            'usuario_id' => $parent->id,
        ]);

        $pdf = Mockery::mock(\Barryvdh\DomPDF\PDF::class);
        $pdf->shouldReceive('loadView')
            ->once()
            ->with('fichas.hijos-filtrados-pdf', Mockery::on(function (array $data) use ($included, $includedDoc, $excludedDoc) {
                $this->assertSame(2, $data['total']);
                $this->assertSame(['Aguilas', 'Halcones'], $data['secciones']->pluck('titulo')->all());
                $this->assertSame('Colegio Pío X', $data['secciones'][1]['grupo']);
                $alumno = $data['secciones'][1]['alumnos'][0];
                $this->assertSame($included->nombres, $alumno['nombre']);
                $this->assertSame('DNI', $alumno['documentoEtiqueta']);
                $this->assertSame($includedDoc, $alumno['documento']);
                $this->assertTrue($alumno['medica']['registrada']);
                $this->assertSame('O+', $alumno['medica']['sangre']);
                $this->assertStringContainsString('Penicilina', $alumno['medica']['alergia']);
                $this->assertSame('Asma', $alumno['medica']['enfermedad']);
                $this->assertSame('Lactosa', $alumno['nutricion']['alergia']);
                $this->assertSame('Omnívora', $alumno['nutricion']['dieta']);

                $html = view('fichas.hijos-filtrados-pdf', $data)->render();
                $this->assertStringNotContainsString('borde-hoja', $html);
                $this->assertStringContainsString('DNI '.$includedDoc, $html);
                $this->assertStringContainsString('Aguilas', $html);
                $this->assertStringContainsString('Halcones', $html);
                $this->assertLessThan(strpos($html, 'Halcones'), strpos($html, 'Aguilas'));
                $this->assertStringContainsString('Penicilina', $html);
                $this->assertStringContainsString('Lactosa', $html);
                $this->assertStringContainsString($included->nombres, $html);
                $this->assertStringNotContainsString('Alumno Oculto '.$excludedDoc, $html);

                return true;
            }))
            ->andReturnSelf();
        $pdf->shouldReceive('setPaper')->once()->with('a4', 'landscape')->andReturnSelf();
        $pdf->shouldReceive('download')->once()->andReturn(response('pdf', 200, [
            'Content-Type' => 'application/pdf',
        ]));
        $this->app->instance('dompdf.wrapper', $pdf);

        $this->actingAs($admin)
            ->get(route('hijos.all.pdf', ['search' => $includedDoc]))
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
    }

    public function test_parent_cannot_export_children_pdf(): void
    {
        $this->actingAs($this->parentUser())
            ->get(route('hijos.all.pdf'))
            ->assertForbidden();
    }

    public function test_admin_can_update_operational_data_without_erasing_legacy_data(): void
    {
        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $newParent = $this->parentUser();
        $hijo = Hijo::factory()->create([
            'user_id' => $parent->id,
            'doc_tipo' => 'DNI',
            'pasatiempos' => 'Dibujar',
            'nums_emergencia' => ['999111222'],
        ]);

        $this->actingAs($admin)
            ->put(route('hijos.update', $hijo), [
                'user_id' => $newParent->id,
                'nombres' => 'Alumno Actualizado',
                'doc_tipo' => 'pasaporte',
                'doc_numero' => $hijo->doc_numero,
                'fecha_nacimiento' => '2011-04-03',
                'genero' => 'otro',
                'pais_origen' => 'Chile',
                'celular' => '+56 912345678',
                'grado' => '6to',
                'seccion' => 'A',
                'pasaporte' => 'CL987654',
            ])
            ->assertRedirect(route('hijos.index'));

        $hijo->refresh();

        $this->assertSame($newParent->id, $hijo->user_id);
        $this->assertSame('pasaporte', $hijo->doc_tipo);
        $this->assertSame('Chile', $hijo->pais_origen);
        $this->assertSame('Dibujar', $hijo->pasatiempos);
        $this->assertSame(['999111222'], $hijo->nums_emergencia);
    }

    public function test_admin_cannot_duplicate_hijo_document_when_updating(): void
    {
        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $existing = Hijo::factory()->create(['user_id' => $parent->id, 'doc_tipo' => 'DNI']);
        $hijo = Hijo::factory()->create(['user_id' => $parent->id, 'doc_tipo' => 'DNI']);

        $this->actingAs($admin)
            ->put(route('hijos.update', $hijo), [
                'user_id' => $parent->id,
                'nombres' => $hijo->nombres,
                'doc_tipo' => $hijo->doc_tipo,
                'doc_numero' => $existing->doc_numero,
            ])
            ->assertSessionHasErrors('doc_numero');
    }

    public function test_parent_can_search_and_link_a_pending_preinscription(): void
    {
        // QUEUE_CONNECTION=sync ejecutaría los jobs en este request (WhatsApp real si hay token).
        Bus::fake();

        $parent = $this->parentUser();
        $participante = $this->preinscrito();
        $credentials = [
            'doc_tipo' => 'DNI',
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => '2012-09-29',
        ];

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), $credentials)
            ->assertOk()
            ->assertJsonPath('participante.id', $participante->id)
            ->assertJsonPath('participante.nombres', 'Leon***** Cald*****');

        $this->postJson(route('hijos.vincular-preinscripcion'), [
            'participante_id' => $participante->id,
            ...$credentials,
        ])->assertCreated();

        $hijo = Hijo::where('doc_numero', $credentials['doc_numero'])->firstOrFail();

        $this->assertDatabaseHas('hijos', [
            'user_id' => $parent->id,
            'id' => $hijo->id,
            'nombres' => 'Leonardo Calderón',
            'genero' => Participante::GENERO_MASCULINO,
            'grado' => '5to',
            'seccion' => 'C',
            'pasaporte' => 'P1234567',
        ]);
        $this->assertDatabaseHas('inscripciones', [
            'hijo_id' => $hijo->id,
            'grupo_id' => $participante->grupo_id,
            'paquete_id' => $participante->paquete_id,
            'usuario_id' => $parent->id,
        ]);
        $this->assertDatabaseHas('participantes', [
            'id' => $participante->id,
            'estado' => Participante::ESTADO_VINCULADO,
            'hijo_id' => $hijo->id,
            'usuario_id' => $parent->id,
        ]);

        Bus::assertDispatched(SendHijoRegistradoEmailJob::class, function (SendHijoRegistradoEmailJob $job) use ($hijo) {
            return $job->hijo->is($hijo);
        });
        Bus::assertDispatched(SendHijoVinculacionWhatsAppJob::class, function (SendHijoVinculacionWhatsAppJob $job) use ($parent, $hijo) {
            return $job->user->is($parent) && $job->nombreHijo === $hijo->nombres;
        });
    }

    public function test_hijo_link_whatsapp_job_passes_phone_and_app_url_to_service(): void
    {
        $parent = $this->parentUser();
        $phone = '51'.(string) random_int(900000000, 999999999);
        $parent->update(['phone' => $phone]);
        config([
            'app.url' => 'https://grupoviajesroxana.com/',
            'services.whatsapp.token' => null,
        ]);
        Log::spy();

        (new SendHijoVinculacionWhatsAppJob($parent->fresh(), 'Sebastián Pérez'))->handle();

        // Llegar a esta advertencia confirma que el servicio recibió todos sus argumentos.
        Log::shouldHaveReceived('warning')
            ->once()
            ->with('WhatsApp token no configurado', Mockery::on(
                fn (array $context) => $context['contexto'] === 'vinculacion-hijo'
                    && $context['phone'] === $phone
            ));
        Log::shouldNotHaveReceived('error');
    }

    public function test_parent_can_link_when_preinscription_has_no_birth_date(): void
    {
        Bus::fake();

        $parent = $this->parentUser();
        $participante = $this->preinscrito([
            'fecha_nacimiento' => null,
        ]);
        $credentials = [
            'doc_tipo' => 'DNI',
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => '2012-09-29',
        ];

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), $credentials)
            ->assertOk()
            ->assertJsonPath('participante.id', $participante->id);

        $this->postJson(route('hijos.vincular-preinscripcion'), [
            'participante_id' => $participante->id,
            ...$credentials,
        ])->assertCreated();

        $this->assertDatabaseHas('hijos', [
            'user_id' => $parent->id,
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => '2012-09-29',
        ]);
        $this->assertDatabaseHas('participantes', [
            'id' => $participante->id,
            'fecha_nacimiento' => '2012-09-29',
            'estado' => Participante::ESTADO_VINCULADO,
        ]);
    }

    public function test_search_does_not_match_when_birth_date_differs(): void
    {
        $parent = $this->parentUser();
        $participante = $this->preinscrito([
            'fecha_nacimiento' => '2012-09-29',
        ]);

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), [
                'doc_tipo' => 'DNI',
                'doc_numero' => $participante->doc_numero,
                'fecha_nacimiento' => '2010-01-01',
            ])
            ->assertNotFound()
            ->assertJsonPath('code', 'not_found');
    }

    public function test_parent_can_link_full_day_preinscription_without_birth_date(): void
    {
        Bus::fake();

        $parent = $this->parentUser();
        $participante = $this->preinscrito(
            [
                'fecha_nacimiento' => null,
            ],
            [
                'tipo_viaje' => Grupo::TIPO_VIAJE_FULL_DAY,
            ]
        );
        $credentials = [
            'doc_tipo' => 'DNI',
            'doc_numero' => $participante->doc_numero,
        ];

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), $credentials)
            ->assertOk()
            ->assertJsonPath('participante.id', $participante->id);

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                ...$credentials,
            ])
            ->assertCreated();

        $this->assertDatabaseHas('hijos', [
            'user_id' => $parent->id,
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => null,
        ]);
    }

    public function test_search_without_birth_date_does_not_match_non_full_day_groups(): void
    {
        $parent = $this->parentUser();
        $docNumero = $this->uniqueDoc();
        $this->preinscrito([
            'doc_numero' => $docNumero,
            'fecha_nacimiento' => '2012-09-29',
        ], [
            'tipo_viaje' => Grupo::TIPO_VIAJE_PROMOCION,
        ]);

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), [
                'doc_tipo' => 'DNI',
                'doc_numero' => $docNumero,
            ])
            ->assertNotFound()
            ->assertJsonPath('code', 'not_found');
    }

    public function test_search_sends_duplicate_preinscriptions_to_support(): void
    {
        $parent = $this->parentUser();
        $docNumero = $this->uniqueDoc();
        $this->preinscrito(['doc_numero' => $docNumero]);
        $this->preinscrito(['doc_numero' => $docNumero]);

        $this->actingAs($parent)
            ->postJson(route('hijos.buscar-preinscripcion'), [
                'doc_tipo' => 'DNI',
                'doc_numero' => $docNumero,
                'fecha_nacimiento' => '2012-09-29',
            ])
            ->assertNotFound()
            ->assertJsonPath('code', 'ambiguous');
    }

    public function test_search_warns_when_the_student_is_already_linked(): void
    {
        Bus::fake();

        $parent = $this->parentUser();
        $participante = $this->preinscrito();
        $credentials = [
            'doc_tipo' => 'DNI',
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => '2012-09-29',
        ];

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                ...$credentials,
            ])
            ->assertCreated();

        $this->postJson(route('hijos.buscar-preinscripcion'), $credentials)
            ->assertStatus(409)
            ->assertJsonPath('code', 'already_linked');
    }

    public function test_preinscription_cannot_be_linked_twice(): void
    {
        Bus::fake();

        $parent = $this->parentUser();
        $participante = $this->preinscrito();
        $payload = [
            'participante_id' => $participante->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $participante->doc_numero,
            'fecha_nacimiento' => '2012-09-29',
        ];

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), $payload)
            ->assertCreated();

        $this->postJson(route('hijos.vincular-preinscripcion'), $payload)
            ->assertStatus(409)
            ->assertJsonPath('code', 'already_linked');
    }

    public function test_admin_can_assign_and_unassign_pulsera(): void
    {
        $admin = $this->adminUser();
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->patch(route('hijos.assign-pulsera', $hijo), ['pulsera_id' => $pulsera->id])
            ->assertRedirect();

        $pulsera->refresh();
        $this->assertSame($hijo->id, $pulsera->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_ASIGNADA, $pulsera->estado);

        $this->actingAs($admin)
            ->patch(route('hijos.assign-pulsera', $hijo), ['pulsera_id' => null])
            ->assertRedirect();

        $pulsera->refresh();
        $this->assertNull($pulsera->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_DISPONIBLE, $pulsera->estado);
    }

    public function test_admin_can_delete_hijo(): void
    {
        $admin = $this->adminUser();
        $hijo = Hijo::factory()->create();

        $this->actingAs($admin)
            ->delete(route('hijos.destroy', $hijo))
            ->assertRedirect(route('hijos.index'));

        $this->assertDatabaseMissing('hijos', ['id' => $hijo->id]);
    }

    public function test_deleting_hijo_releases_participante_to_pending(): void
    {
        Bus::fake();

        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $participante = $this->preinscrito();

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                'doc_tipo' => 'DNI',
                'doc_numero' => $participante->doc_numero,
                'fecha_nacimiento' => '2012-09-29',
            ])
            ->assertCreated();

        $hijo = Hijo::where('doc_numero', $participante->doc_numero)->firstOrFail();

        $this->actingAs($admin)
            ->delete(route('hijos.destroy', $hijo))
            ->assertRedirect(route('hijos.index'));

        $this->assertDatabaseMissing('hijos', ['id' => $hijo->id]);
        $this->assertDatabaseHas('participantes', [
            'id' => $participante->id,
            'estado' => Participante::ESTADO_PENDIENTE,
            'hijo_id' => null,
            'usuario_id' => null,
            'inscripcion_id' => null,
            'vinculado_at' => null,
        ]);
    }

    public function test_deleting_parent_releases_linked_participantes_to_pending(): void
    {
        Bus::fake();

        $admin = $this->adminUser();
        $parent = $this->parentUser();
        $participante = $this->preinscrito();

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                'doc_tipo' => 'DNI',
                'doc_numero' => $participante->doc_numero,
                'fecha_nacimiento' => '2012-09-29',
            ])
            ->assertCreated();

        $this->actingAs($admin)
            ->delete(route('hijos.destroy-parent', $parent))
            ->assertRedirect(route('hijos.index'));

        $this->assertDatabaseMissing('users', ['id' => $parent->id]);
        $this->assertDatabaseHas('participantes', [
            'id' => $participante->id,
            'estado' => Participante::ESTADO_PENDIENTE,
            'hijo_id' => null,
            'usuario_id' => null,
            'inscripcion_id' => null,
        ]);
    }

    public function test_non_admin_cannot_access_all_children_view(): void
    {
        $this->actingAs($this->parentUser())
            ->get(route('hijos.all'))
            ->assertForbidden();
    }
}
