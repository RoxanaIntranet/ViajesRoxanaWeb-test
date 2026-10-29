<?php

namespace Tests\Feature;

use App\Jobs\SendFichasCompletasEmailJob;
use App\Jobs\SendFichasCompletasWhatsAppJob;
use App\Models\ContactoEmergencia;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Notificacion;
use App\Models\NutricionFicha;
use App\Models\Paquete;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\Subgrupo;
use App\Models\Trazabilidad;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Mockery;
use Tests\TestCase;

class PerfilHijoContactosEmergenciaTest extends TestCase
{
    use RefreshDatabase;

    public function test_pdf_solo_se_descarga_con_fichas_completas_y_por_el_padre(): void
    {
        [$padre, $hijo] = $this->padreConHijo([
            'porcentaje_perfil' => 100,
            'genero' => 'masculino',
            'pais_origen' => 'Perú',
            'celular' => '+51987654321',
        ]);
        $subgrupo = $this->subgrupoActivoConInscripcion($padre, $hijo);
        $grupo = $subgrupo->grupo;
        $grupo->update(['tipo_viaje' => Grupo::TIPO_VIAJE_FULL_DAY, 'ver_fichas' => true]);
        $url = route('perfil.hijo.pdf', ['hijo' => $hijo->id]);

        $this->actingAs($padre)->get($url)->assertForbidden();
        SaludFicha::create(['hijo_id' => $hijo->id, 'porcentaje_salud' => 100]);
        NutricionFicha::create(['hijo_id' => $hijo->id, 'porcentaje_nutricion' => 100]);
        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $response->getContent());
        $this->assertStringContainsString('attachment;', $response->headers->get('Content-Disposition'));

        $grupo->update(['tipo_viaje' => Grupo::TIPO_VIAJE_PROMOCION]);
        $this->get($url)->assertForbidden(); // Falta equipaje para este tipo de viaje.
        $this->actingAs(User::factory()->create(['rol' => 1]))->get($url)->assertForbidden();
    }

    public function test_nutricion_guarda_reaccion_e_indicaciones_y_las_limpia_al_marcar_no(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo();
        $payload = [
            'tiene_alergia_alimentaria' => 'Sí',
            'alimento_alergia' => 'Maní',
            'reaccion_alergia' => 'Urticaria',
            'indicaciones_reaccion' => 'Seguir el plan entregado por su médico.',
            'especificar_dieta' => 'Omnívora',
        ];

        $this->actingAs($padre)->post(route('nutricion.ficha.store', $hijo), $payload)
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('nutricion_fichas', [
            'hijo_id' => $hijo->id,
            'reaccion_alergia' => 'Urticaria',
            'indicaciones_reaccion' => $payload['indicaciones_reaccion'],
        ]);

        $payload['tiene_alergia_alimentaria'] = 'No';
        $this->post(route('nutricion.ficha.store', $hijo), $payload)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('nutricion_fichas', [
            'hijo_id' => $hijo->id,
            'reaccion_alergia' => '__NO_APLICA__',
            'indicaciones_reaccion' => null,
        ]);
    }

    public function test_datos_personales_conservan_contactos_e_identidad(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo();
        $identity = $hijo->only(['nombres', 'doc_numero', 'fecha_nacimiento']);
        $this->actingAs($padre)->post(route('perfil.hijo.update', $hijo), [
            'contactos_emergencia' => [[
                'nombre' => 'Rosa Pérez', 'parentesco' => 'Abuelo(a)',
                'telefono_country_code' => '51', 'telefono' => '912345678',
            ]],
        ])->assertSessionHasNoErrors();
        $contactId = $hijo->contactosEmergencia()->firstOrFail()->id;

        $this->actingAs($padre)->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'genero' => 'femenino', 'pais_origen' => 'Perú', 'celular' => '+51 900 111 222',
                'nombres' => 'No cambiar', 'doc_numero' => '00000000', 'fecha_nacimiento' => '2000-01-01',
            ])->assertRedirect(route('perfil.hijo', $hijo))->assertSessionHasNoErrors();
        $hijo->refresh();
        $this->assertEquals($identity, $hijo->only(['nombres', 'doc_numero', 'fecha_nacimiento']));
        $this->assertSame('Perú', $hijo->pais_origen);
        $this->assertSame(100, $hijo->porcentaje_perfil);
        $this->assertSame($contactId, $hijo->contactosEmergencia()->firstOrFail()->id);
        $this->assertSame(['51912345678'], $hijo->nums_emergencia);
    }

    public function test_solo_el_telefono_es_obligatorio_en_datos_personales(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo([
            'genero' => null,
            'pais_origen' => null,
            'celular' => null,
        ]);

        $this->actingAs($padre)->post(route('perfil.hijo.update', $hijo), [
            'seccion' => 'datos_personales',
            'genero' => '',
            'pais_origen' => '',
            'celular' => '+51987654321',
        ])->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'datos_personales')
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('hijos', [
            'id' => $hijo->id,
            'genero' => null,
            'pais_origen' => null,
            'celular' => '+51987654321',
        ]);

        $this->actingAs($padre)->post(route('perfil.hijo.update', $hijo), [
            'seccion' => 'datos_personales',
            'celular' => '',
        ])->assertSessionHasErrors('celular');
    }

    public function test_perfil_muestra_al_padre_aparte_de_los_contactos_extra(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->actingAs($padre)
            ->get(route('perfil.hijo', $hijo))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PerfilHijo')
                ->where('hijo.padre.name', 'María López')
                ->where('hijo.padre.phone', '987654321')
                ->where('hijo.contactos_emergencia', [])
            );
    }

    public function test_padre_puede_guardar_familiares_extra_distintos_a_su_cuenta(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo();

        $this->actingAs($padre)
            ->post(route('perfil.hijo.update', $hijo), [
                'pais_origen' => 'Perú',
                'contactos_emergencia' => [
                    [
                        'nombre' => 'Rosa Pérez',
                        'parentesco' => 'Abuelo(a)',
                        'telefono_country_code' => '51',
                        'telefono' => '912345678',
                        'recibe_notificaciones' => true,
                    ],
                ],
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'perfil')
            ->assertSessionHasNoErrors();

        // Sin inscripción el grupo no pide fichas médicas: no es el aviso de las 3 fichas.
        Bus::assertNotDispatched(SendFichasCompletasEmailJob::class);
        Bus::assertNotDispatched(SendFichasCompletasWhatsAppJob::class);

        $this->assertDatabaseCount('contactos_emergencia', 1);
        $this->assertDatabaseHas('contactos_emergencia', [
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'telefono' => '51912345678',
            'es_principal' => 1,
            'recibe_notificaciones' => 1,
        ]);

        $hijo->refresh();
        $this->assertSame(['51912345678'], $hijo->nums_emergencia);
        $this->assertSame(100, $hijo->porcentaje_perfil);
    }

    public function test_guardar_perfil_sin_genero_pais_ni_celular_no_borra_los_valores(): void
    {
        [$padre, $hijo] = $this->padreConHijo([
            'genero' => 'femenino',
            'pais_origen' => 'Perú',
            'celular' => '912345678',
        ]);

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'informacion_adicional' => 'Llamar primero a Rosa.',
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionMissing('ficha_toast')
            ->assertSessionHasNoErrors();

        $hijo->refresh();
        $this->assertSame('femenino', $hijo->genero);
        $this->assertSame('Perú', $hijo->pais_origen);
        $this->assertSame('912345678', $hijo->celular);
        $this->assertSame('Llamar primero a Rosa.', $hijo->informacion_adicional);
    }

    public function test_guarda_varios_contactos_con_notificaciones_por_whatsapp(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->actingAs($padre)
            ->post(route('perfil.hijo.update', $hijo), [
                'pais_origen' => 'Perú',
                'contactos_emergencia' => [
                    ['nombre' => 'Rosa Pérez', 'parentesco' => 'Abuelo(a)', 'telefono' => '912345678', 'recibe_notificaciones' => false],
                    ['nombre' => 'Ana Torres', 'parentesco' => 'Tío(a)', 'telefono' => '923456789', 'recibe_notificaciones' => false],
                ],
            ])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('contactos_emergencia', 2);
        $this->assertDatabaseHas('contactos_emergencia', ['hijo_id' => $hijo->id, 'nombre' => 'Rosa Pérez', 'recibe_notificaciones' => 1]);
        $this->assertDatabaseHas('contactos_emergencia', ['hijo_id' => $hijo->id, 'nombre' => 'Ana Torres', 'recibe_notificaciones' => 1]);
    }

    public function test_padre_puede_corregir_genero_pais_y_celular(): void
    {
        [$padre, $hijo] = $this->padreConHijo([
            'genero' => 'masculino',
            'pais_origen' => 'Chile',
            'celular' => '',
        ]);

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'genero' => 'femenino',
                'pais_origen' => 'Perú',
                'celular_country_code' => '51',
                'celular' => '912345678',
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionMissing('ficha_toast')
            ->assertSessionHasNoErrors();

        $hijo->refresh();
        $this->assertSame('femenino', $hijo->genero);
        $this->assertSame('Perú', $hijo->pais_origen);
        $this->assertSame('51912345678', $hijo->celular);
    }

    public function test_guarda_el_celular_del_estudiante_con_codigo_de_pais(): void
    {
        [$padre, $hijo] = $this->padreConHijo([
            'celular' => '',
        ]);

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'celular_country_code' => '593',
                'celular' => '987654321',
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionHasNoErrors();

        $this->assertSame('593987654321', $hijo->refresh()->celular);
    }

    public function test_puede_borrar_el_celular_del_estudiante(): void
    {
        [$padre, $hijo] = $this->padreConHijo([
            'celular' => '51912345678',
        ]);

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'celular_country_code' => '51',
                'celular' => '',
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionHasNoErrors();

        $this->assertNull($hijo->refresh()->celular);
    }

    public function test_no_permite_usar_el_telefono_del_padre_como_contacto_extra(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'contactos_emergencia' => [
                    [
                        'nombre' => 'María López',
                        'parentesco' => 'Madre',
                        'telefono' => '987 654 321',
                        'recibe_notificaciones' => true,
                    ],
                ],
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionHasErrors('contactos_emergencia.0.telefono');

        $this->assertDatabaseCount('contactos_emergencia', 0);
    }

    public function test_guarda_el_telefono_del_familiar_con_codigo_de_pais(): void
    {
        [$padre, $hijo] = $this->padreConHijo();

        $this->actingAs($padre)
            ->post(route('perfil.hijo.update', $hijo), [
                'pais_origen' => 'Perú',
                'contactos_emergencia' => [
                    [
                        'nombre' => 'Ana Torres',
                        'parentesco' => 'Tío(a)',
                        'telefono_country_code' => '593',
                        'telefono' => '987654321',
                        'recibe_notificaciones' => true,
                    ],
                ],
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'perfil')
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('contactos_emergencia', [
            'hijo_id' => $hijo->id,
            'telefono' => '593987654321',
        ]);
    }

    public function test_otro_padre_no_puede_editar_el_perfil(): void
    {
        [, $hijo] = $this->padreConHijo();
        $otroPadre = User::factory()->create(['rol' => 1]);

        $this->actingAs($otroPadre)
            ->post(route('perfil.hijo.update', $hijo), [
                'contactos_emergencia' => [
                    [
                        'nombre' => 'Intruso',
                        'parentesco' => 'Otros',
                        'telefono' => '900111222',
                        'recibe_notificaciones' => true,
                    ],
                ],
            ])
            ->assertForbidden();
    }

    public function test_padre_no_puede_cambiar_user_id_ni_password_hijo_desde_el_perfil(): void
    {
        [$padre, $hijo] = $this->padreConHijo(['password_hijo' => 'secreto-original']);
        $otro = User::factory()->create(['rol' => 1]);

        $this->actingAs($padre)
            ->from(route('perfil.hijo', $hijo))
            ->post(route('perfil.hijo.update', $hijo), [
                'user_id' => $otro->id,
                'password_hijo' => 'hackeado',
                'ver_fichas' => false,
                'pais_origen' => 'Perú',
            ])
            ->assertRedirect(route('perfil.hijo', $hijo))
            ->assertSessionHasNoErrors();

        $hijo->refresh();
        $this->assertSame($padre->id, $hijo->user_id);
        $this->assertSame('secreto-original', $hijo->password_hijo);
        $this->assertTrue($hijo->ver_fichas);
    }

    public function test_guardar_ficha_salud_conserva_adjunto_si_no_se_envia_otro(): void
    {
        Storage::fake('public');
        [$padre, $hijo] = $this->padreConHijo();
        $this->subgrupoActivoConInscripcion($padre, $hijo);

        $this->actingAs($padre)
            ->post(route('salud.ficha.store', $hijo), [
                'grupo_sanguineo' => 'O',
                'factor_rh' => '+',
                'recibe_tratamientos' => 'No',
                'tiene_seguro_particular' => 'No',
                'informacion_adicional' => '',
                'archivo_adjunto' => UploadedFile::fake()->create('receta.pdf', 100, 'application/pdf'),
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'salud');

        $ruta = SaludFicha::where('hijo_id', $hijo->id)->first()->archivos_adjuntos;
        $this->assertNotEmpty($ruta);

        $this->actingAs($padre)
            ->post(route('salud.ficha.store', $hijo), [
                'grupo_sanguineo' => 'A',
                'factor_rh' => '-',
                'recibe_tratamientos' => 'No',
                'tiene_seguro_particular' => 'No',
                'informacion_adicional' => '',
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'salud');

        $this->assertSame($ruta, SaludFicha::where('hijo_id', $hijo->id)->first()->archivos_adjuntos);
        $this->assertSame('A', SaludFicha::where('hijo_id', $hijo->id)->first()->grupo_sanguineo);
    }

    public function test_guardar_ficha_nutricion_sin_las_demas_vuelve_al_inicio(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo();
        $this->subgrupoActivoConInscripcion($padre, $hijo);

        $this->actingAs($padre)
            ->post(route('nutricion.ficha.store', $hijo), [
                'tiene_alergia_alimentaria' => 'No',
                'especificar_dieta' => 'Omnívora',
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'nutricion')
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('nutricion_fichas', [
            'hijo_id' => $hijo->id,
            'especificar_dieta' => 'Omnívora',
        ]);
        Bus::assertNotDispatched(SendFichasCompletasEmailJob::class);
        Bus::assertNotDispatched(SendFichasCompletasWhatsAppJob::class);
    }

    public function test_completar_las_tres_fichas_redirige_al_inicio_y_avisa_al_padre(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo(['nombres' => 'Pedro López']);
        $this->subgrupoActivoConInscripcion($padre, $hijo);
        $this->completarPerfilYSalud($hijo);

        $this->actingAs($padre)
            ->post(route('nutricion.ficha.store', $hijo), [
                'tiene_alergia_alimentaria' => 'No',
                'especificar_dieta' => 'Omnívora',
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'nutricion')
            ->assertSessionHasNoErrors();

        Bus::assertDispatched(SendFichasCompletasEmailJob::class, function (SendFichasCompletasEmailJob $job) use ($hijo) {
            return $job->hijo->is($hijo);
        });
        Bus::assertDispatched(SendFichasCompletasWhatsAppJob::class, function (SendFichasCompletasWhatsAppJob $job) use ($hijo) {
            return $job->hijo->is($hijo);
        });
    }

    public function test_volver_a_guardar_con_las_tres_fichas_completas_no_repite_el_aviso(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo();
        $this->subgrupoActivoConInscripcion($padre, $hijo);
        $this->completarPerfilYSalud($hijo);

        NutricionFicha::create([
            'hijo_id' => $hijo->id,
            'especificar_dieta' => 'Omnívora',
            'alimento_alergia' => '__NO_APLICA__',
            'porcentaje_nutricion' => 100,
        ]);

        $this->actingAs($padre)
            ->post(route('nutricion.ficha.store', $hijo), [
                'tiene_alergia_alimentaria' => 'No',
                'especificar_dieta' => 'Omnívora',
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'nutricion');

        Bus::assertNotDispatched(SendFichasCompletasEmailJob::class);
        Bus::assertNotDispatched(SendFichasCompletasWhatsAppJob::class);
    }

    public function test_completar_datos_personales_como_ultima_ficha_tambien_avisa(): void
    {
        Bus::fake();
        [$padre, $hijo] = $this->padreConHijo(['nombres' => 'Pedro López']);
        $this->subgrupoActivoConInscripcion($padre, $hijo);

        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'O',
            'factor_rh' => '+',
            'porcentaje_salud' => 100,
        ]);
        NutricionFicha::create([
            'hijo_id' => $hijo->id,
            'especificar_dieta' => 'Omnívora',
            'alimento_alergia' => '__NO_APLICA__',
            'porcentaje_nutricion' => 100,
        ]);

        $this->actingAs($padre)
            ->post(route('perfil.hijo.update', $hijo), [
                'contactos_emergencia' => [
                    [
                        'nombre' => 'Rosa Pérez',
                        'parentesco' => 'Abuelo(a)',
                        'telefono_country_code' => '51',
                        'telefono' => '912345678',
                        'recibe_notificaciones' => true,
                    ],
                ],
            ])
            ->assertRedirect($this->inicioDelHijo($hijo))
            ->assertSessionHas('ficha_toast', 'perfil');

        Bus::assertDispatched(SendFichasCompletasEmailJob::class);
        Bus::assertDispatched(SendFichasCompletasWhatsAppJob::class);
    }

    public function test_fichas_completas_whatsapp_job_usa_el_telefono_del_padre(): void
    {
        $parent = User::factory()->create([
            'name' => 'María López',
            'phone' => '51987654321',
            'rol' => 1,
        ]);
        $hijo = Hijo::factory()->for($parent)->create(['nombres' => 'Pedro López']);
        config(['services.whatsapp.token' => null]);
        Log::spy();

        (new SendFichasCompletasWhatsAppJob($hijo))->handle();

        Log::shouldHaveReceived('warning')
            ->once()
            ->with('WhatsApp token no configurado', Mockery::on(
                fn (array $context) => $context['contexto'] === 'fichas-completas'
                    && $context['phone'] === '51987654321'
            ));
        Log::shouldNotHaveReceived('error');
    }

    public function test_plantilla_de_correo_de_fichas_completas_incluye_al_alumno(): void
    {
        $user = User::factory()->make(['name' => 'María López']);
        $hijo = Hijo::factory()->make(['nombres' => 'Pedro López']);

        $html = view('emails.fichas-completas', [
            'user' => $user,
            'hijo' => $hijo,
            'appUrl' => 'https://grupoviajesroxana.com',
        ])->render();

        $this->assertStringContainsString('Pedro López', $html);
        $this->assertStringContainsString('Datos personales', $html);
        $this->assertStringContainsString('Datos médicos', $html);
        $this->assertStringContainsString('Ficha nutricional', $html);
        $this->assertStringContainsString('https://grupoviajesroxana.com', $html);
    }

    public function test_home_no_expone_password_hijo(): void
    {
        [$padre, $hijo] = $this->padreConHijo(['password_hijo' => 'no-debe-verse']);

        $this->actingAs($padre)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->missing('user_with_children.hijos.0.password_hijo')
            );

        $this->assertSame('no-debe-verse', $hijo->fresh()->password_hijo);
    }

    public function test_ficha_nfc_prioriza_contactos_extra_sobre_nums_emergencia(): void
    {
        [, $hijo] = $this->padreConHijo([
            'nombres' => 'Pedro López',
            'nums_emergencia' => ['999888777'],
        ]);

        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '912345678',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('ficha.telefonos_emergencia', ['912345678'])
            );
    }

    public function test_ficha_nfc_usa_nums_emergencia_si_no_hay_contactos_extra(): void
    {
        [, $hijo] = $this->padreConHijo([
            'nombres' => 'Pedro López',
            'nums_emergencia' => ['999888777', '988777666'],
        ]);

        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('ficha.telefonos_emergencia', ['999888777', '988777666'])
            );
    }

    public function test_borrar_hijo_tambien_borra_contactos_extra(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        [, $hijo] = $this->padreConHijo();

        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '912345678',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);

        $this->actingAs($admin)
            ->delete(route('hijos.destroy', $hijo))
            ->assertRedirect(route('hijos.index'));

        $this->assertDatabaseMissing('hijos', ['id' => $hijo->id]);
        $this->assertDatabaseMissing('contactos_emergencia', ['hijo_id' => $hijo->id]);
    }

    public function test_trazabilidad_notifica_al_padre_y_al_familiar_con_avisos_activos(): void
    {
        [$padre, $hijo] = $this->padreConHijo();
        $subgrupo = $this->subgrupoActivoConInscripcion($padre, $hijo);

        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '912345678',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);

        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Luis Pérez',
            'parentesco' => 'Tío(a)',
            'telefono' => '911222333',
            'recibe_notificaciones' => false,
            'es_principal' => false,
        ]);

        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->post(route('trazabilidad.enviar-mensaje', $subgrupo), [
                'descripcion' => 'Llegamos al hotel.',
                'url_mapa' => 'https://gps.viajesroxana.com/ui/sharing/ejemplo-subgrupo',
                'latitud' => -12.0464,
                'longitud' => -77.0428,
            ])
            ->assertRedirect(route('trazabilidad.index'))
            ->assertSessionHasNoErrors();

        $celulares = Notificacion::query()->pluck('celular')->all();
        $this->assertEqualsCanonicalizing(['51987654321', '51912345678'], $celulares);
        $this->assertCount(1, Trazabilidad::all());
        $this->assertDatabaseHas('trazabilidad', ['hijo_id' => $hijo->id]);
        $this->assertDatabaseHas('subgrupos', [
            'id' => $subgrupo->id,
            'url_mapa' => 'https://gps.viajesroxana.com/ui/sharing/ejemplo-subgrupo',
        ]);
    }

    private function completarPerfilYSalud(Hijo $hijo): void
    {
        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '51912345678',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);

        $hijo->update([
            'nums_emergencia' => ['51912345678'],
            'porcentaje_perfil' => 100,
        ]);

        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'O',
            'factor_rh' => '+',
            'porcentaje_salud' => 100,
        ]);
    }

    private function inicioDelHijo(Hijo $hijo): string
    {
        return '/?tab=datos&hijo='.$hijo->id;
    }

    /**
     * @return array{0: User, 1: Hijo}
     */
    private function padreConHijo(array $hijoAttrs = []): array
    {
        $padre = User::factory()->create([
            'name' => 'María López',
            'phone' => '987654321',
            'rol' => 1,
            'parentesco' => 2,
        ]);

        $hijo = Hijo::factory()->for($padre)->create($hijoAttrs);

        return [$padre, $hijo];
    }

    private function subgrupoActivoConInscripcion(User $padre, Hijo $hijo): Subgrupo
    {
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

        $subgrupo = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => 'Subgrupo 1',
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Carlos',
            'celular_encargado_principal' => '900000000',
            'activo' => true,
        ]);

        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);

        return $subgrupo;
    }
}
