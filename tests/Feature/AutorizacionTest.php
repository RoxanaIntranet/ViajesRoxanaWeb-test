<?php

namespace Tests\Feature;

use App\Jobs\SendAutorizacionAvisoJob;
use App\Jobs\SendAutorizacionComprobanteJob;
use App\Jobs\SendEliminacionCuentaConfirmacionJob;
use App\Mail\AutorizacionOtpMail;
use App\Mail\EliminacionCuentaMail;
use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use App\Models\AutorizacionVersion;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AutorizacionTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        $this->travelBack();

        parent::tearDown();
    }

    public function test_blank_consequence_stays_hidden_for_the_parent_and_the_pdf(): void
    {
        Queue::fake();
        [$admin, $padre, $grupo] = $this->viaje();

        $this->actingAs($admin)
            ->post(route('autorizaciones.store'), $this->datos($grupo, ['si_no_autoriza' => '']))
            ->assertRedirect();

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->assertSame('', $autorizacion->si_no_autoriza);

        $this->actingAs($admin)->post(route('autorizaciones.publicar', $autorizacion))->assertRedirect();
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.show', $respuesta))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('autorizacion.si_no_autoriza', null));

        $html = view('autorizaciones.comprobante-pdf', [
            'logoSrc' => null,
            'codigo' => 'VR-1',
            'confirmadoEn' => '03/11/2026 10:00 (hora de Perú)',
            'respuesta' => 'Sí, autorizo',
            'alumno' => 'María López',
            'documento' => '—',
            'padre' => 'Padre',
            'parentesco' => 'Madre',
            'titulo' => 'Salida en bote',
            'detalle' => "Sábado 15.\nDura 3 horas.",
            'si_no_autoriza' => null,
            'version' => 1,
        ])->render();

        $this->assertStringNotContainsString('Si no autoriza', $html);
        $this->assertStringContainsString('Sábado 15.', $html);

        $correo = (new AutorizacionOtpMail($padre, 'María López', '123456', 5))->render();
        $this->assertStringContainsString('123456', $correo);
        $this->assertStringContainsString('María López', $correo);
    }

    public function test_admin_can_delete_a_published_authorization_and_its_receipt(): void
    {
        Mail::fake();
        Queue::fake();
        Storage::fake('local');

        [$admin, $padre, $grupo] = $this->viaje();
        $autorizacion = $this->publicar($admin, $grupo);
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();
        $this->confirmar($padre, $respuesta, 'autorizado');
        $respuesta->refresh();
        Storage::disk('local')->assertExists($respuesta->pdf_path);

        $this->actingAs($admin)
            ->delete(route('autorizaciones.destroy', $autorizacion))
            ->assertRedirect(route('autorizaciones.index'));

        $this->assertDatabaseMissing('autorizaciones', ['id' => $autorizacion->id]);
        $this->assertDatabaseMissing('autorizacion_respuestas', ['id' => $respuesta->id]);
        Storage::disk('local')->assertMissing($respuesta->pdf_path);

        $this->actingAs($padre)->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->where('autorizaciones_pendientes', [])
        );
    }

    public function test_parent_cannot_open_the_admin_module(): void
    {
        $padre = User::factory()->create(['rol' => 1, 'is_admin' => false]);

        $this->actingAs($padre)->get(route('autorizaciones.index'))->assertForbidden();
    }

    public function test_publish_opens_one_pending_row_and_shows_it_on_home(): void
    {
        Queue::fake();
        [$admin, $padre, $grupo] = $this->viaje();
        $otro = User::factory()->create(['rol' => 1]);

        $this->actingAs($admin)
            ->post(route('autorizaciones.store'), $this->datos($grupo))
            ->assertRedirect();

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->assertSame(Autorizacion::BORRADOR, $autorizacion->estado);

        $this->actingAs($padre)->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->where('autorizaciones_pendientes', [])
        );

        $this->actingAs($admin)
            ->post(route('autorizaciones.publicar', $autorizacion))
            ->assertRedirect();

        $respuesta = AutorizacionRespuesta::query()->firstOrFail();
        $this->assertSame(AutorizacionRespuesta::PENDIENTE, $respuesta->estado);
        $this->assertSame(1, AutorizacionVersion::query()->count());

        Queue::assertNotPushed(SendAutorizacionAvisoJob::class);

        $this->actingAs($admin)
            ->post(route('autorizaciones.reenviar', $autorizacion))
            ->assertRedirect();

        Queue::assertPushed(SendAutorizacionAvisoJob::class);

        $this->actingAs($padre)->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->has('autorizaciones_pendientes', 1)
            ->where('autorizaciones_pendientes.0.respuesta_id', $respuesta->id)
            ->where('autorizaciones_pendientes.0.titulo', 'Salida en bote')
        );

        $this->actingAs($otro)->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->where('autorizaciones_pendientes', [])
        );
    }

    public function test_parent_confirms_with_code_and_keeps_the_exact_text(): void
    {
        Mail::fake();
        Queue::fake();
        Storage::fake('local');

        [$admin, $padre, $grupo, $hijo] = $this->viaje();
        $padre->update(['parentesco' => 2]);
        $autorizacion = $this->publicar($admin, $grupo);
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();

        $this->actingAs($padre)
            ->postJson(route('mis-autorizaciones.codigo', $respuesta), ['channel' => 'email'])
            ->assertOk();

        $code = null;
        Mail::assertSent(AutorizacionOtpMail::class, function (AutorizacionOtpMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $this->actingAs($padre)
            ->post(route('mis-autorizaciones.confirmar', $respuesta), $this->payload('autorizado', $code))
            ->assertRedirect('/')
            ->assertSessionHas('comprobante_url', route('mis-autorizaciones.comprobante', $respuesta));

        $respuesta->refresh();
        $this->assertSame(AutorizacionRespuesta::AUTORIZADO, $respuesta->estado);
        $this->assertSame($padre->id, $respuesta->user_id);
        $this->assertSame('Madre', $respuesta->parentesco);
        $this->assertSame($hijo->nombres, $respuesta->nombre_hijo);
        $this->assertNotNull($respuesta->confirmado_at);
        $this->assertNotNull($respuesta->pdf_path);
        Storage::disk('local')->assertExists($respuesta->pdf_path);

        $version = $respuesta->version;
        $this->assertSame(
            Autorizacion::hashContenido($autorizacion->fresh()->only(Autorizacion::CAMPOS_TEXTO)),
            $version->contenido_hash
        );

        Queue::assertPushed(SendAutorizacionComprobanteJob::class);

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.comprobante', $respuesta))
            ->assertOk();

        $this->actingAs($padre)->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->has('autorizaciones_pendientes', 1)
            ->where('autorizaciones_pendientes.0.estado', 'autorizado')
            ->where('autorizaciones_pendientes.0.respuesta_id', $respuesta->id)
        );
    }

    public function test_changing_published_text_asks_again_and_keeps_the_old_answer(): void
    {
        Mail::fake();
        Queue::fake();
        Storage::fake('local');

        [$admin, $padre, $grupo] = $this->viaje();
        $autorizacion = $this->publicar($admin, $grupo);
        $this->confirmar($padre, AutorizacionRespuesta::query()->firstOrFail(), 'autorizado');

        $this->actingAs($admin)
            ->put(route('autorizaciones.update', $autorizacion), $this->datos($grupo, [
                'detalle' => "Sábado 15, de 9:00 a.m. a 12:00 m.\nAhora es una caminata, no una salida en bote.",
            ]))
            ->assertRedirect();

        $autorizacion->refresh();
        $this->assertSame(2, $autorizacion->version_actual);
        $this->assertSame(1, AutorizacionRespuesta::query()->where('estado', AutorizacionRespuesta::AUTORIZADO)->count());

        $nueva = AutorizacionRespuesta::query()->where('estado', AutorizacionRespuesta::PENDIENTE)->firstOrFail();
        $this->assertNotSame(
            AutorizacionRespuesta::query()->where('estado', AutorizacionRespuesta::AUTORIZADO)->first()->version->contenido_hash,
            $nueva->version->contenido_hash
        );

        $this->actingAs($padre)->get('/')->assertInertia(fn ($page) => $page
            ->has('autorizaciones_pendientes', 1)
            ->where('autorizaciones_pendientes.0.respuesta_id', $nueva->id)
        );

        $anterior = AutorizacionRespuesta::query()->where('estado', AutorizacionRespuesta::AUTORIZADO)->first();
        $this->actingAs($padre)
            ->post(route('mis-autorizaciones.confirmar', $anterior), $this->payload('no_autorizado', '000000'))
            ->assertSessionHasErrors('decision');

        $this->assertSame(AutorizacionRespuesta::AUTORIZADO, $anterior->fresh()->estado);
    }

    public function test_deadline_close_and_other_parent_block_the_answer(): void
    {
        Queue::fake();
        [$admin, $padre, $grupo] = $this->viaje();
        $otro = User::factory()->create(['rol' => 1]);
        $autorizacion = $this->publicar($admin, $grupo, now()->addHour()->format('Y-m-d\TH:i'));
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();

        $this->actingAs($otro)
            ->get(route('mis-autorizaciones.show', $respuesta))
            ->assertForbidden();

        $this->travel(2)->hours();

        $this->actingAs($padre)
            ->post(route('mis-autorizaciones.confirmar', $respuesta), $this->payload('autorizado', '000000'))
            ->assertSessionHasErrors('decision');

        $this->travelBack();
        $autorizacion->update(['fecha_limite' => now()->addDay()]);

        $this->actingAs($admin)->post(route('autorizaciones.cerrar', $autorizacion))->assertRedirect();

        $this->actingAs($padre)
            ->post(route('mis-autorizaciones.confirmar', $respuesta), $this->payload('autorizado', '000000'))
            ->assertSessionHasErrors('decision');

        $this->assertSame(AutorizacionRespuesta::PENDIENTE, $respuesta->fresh()->estado);
    }

    public function test_subgrupo_scope_skips_students_outside_it(): void
    {
        Queue::fake();
        $admin = User::factory()->create(['is_admin' => true, 'rol' => 1]);
        $paquete = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Paracas', 'activo' => true]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo A',
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
        ]);
        $bus1 = $this->subgrupo($grupo, 'Bus 1');
        $bus2 = $this->subgrupo($grupo, 'Bus 2');
        $padre = User::factory()->create(['rol' => 1]);
        $enBus = Hijo::factory()->for($padre)->create(['nombres' => 'Ana Bus']);
        $fuera = Hijo::factory()->for($padre)->create(['nombres' => 'Luis Hotel']);
        $this->inscribir($enBus, $padre, $paquete, $grupo, $bus1);
        $this->inscribir($fuera, $padre, $paquete, $grupo, $bus2);

        $this->publicar($admin, $grupo, null, [$bus1->id]);

        $nombres = AutorizacionRespuesta::query()->pluck('nombre_hijo')->all();
        $this->assertSame(['Ana Bus'], $nombres);

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->actingAs($admin)
            ->get(route('autorizaciones.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('autorizaciones.0.subgrupo_ids', [$bus1->id])
            );

        $this->actingAs($admin)
            ->get(route('autorizaciones.show', $autorizacion))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('respuestas.0.alumno', 'Ana Bus')
                ->where('respuestas.0.subgrupo', 'Bus 1')
                ->where('subgrupos.0.nombre', 'Bus 1')
            );
    }

    public function test_rich_text_is_cleaned_shown_to_the_parent_and_bold_asks_again(): void
    {
        Queue::fake();
        [$admin, $padre, $grupo] = $this->viaje();

        $this->actingAs($padre)
            ->postJson(route('autorizaciones.vista-previa'), ['detalle' => '<p>Hola</p>'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->postJson(route('autorizaciones.vista-previa'), [
                'detalle' => '<p>Hola</p><script>no</script>',
            ])
            ->assertOk()
            ->assertJsonPath('html', '<p>Hola</p>');

        $this->actingAs($admin)->post(route('autorizaciones.store'), $this->datos($grupo, [
            'detalle' => '<p onclick="x">Hola <b>padre</b></p><script>alert(1)</script><p style="font-size:1px;color:#fff">cláusula</p>',
        ]))->assertRedirect();

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->assertSame('<p>Hola <strong>padre</strong></p><p>cláusula</p>', $autorizacion->detalle);

        $this->actingAs($admin)->post(route('autorizaciones.publicar', $autorizacion))->assertRedirect();
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.show', $respuesta))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('autorizacion.detalle_html', '<p>Hola <strong>padre</strong></p><p>cláusula</p>')
                ->where('autorizacion.declaracion', Autorizacion::DECLARACION)
                ->where('autorizacion.casilla', Autorizacion::CASILLA)
                ->where('autorizacion.hijo_nombre', 'María López')
                ->where('autorizacion.apoderado', $padre->name)
                ->where('autorizacion.parentesco', null)
            );

        $this->actingAs($padre)
            ->post(route('mis-autorizaciones.confirmar', $respuesta), [
                'decision' => 'autorizado',
                'code' => '000000',
                'leyo' => true,
                'declaracion' => 'Una frase distinta',
                'casilla' => Autorizacion::CASILLA,
            ])
            ->assertSessionHasErrors('declaracion');
        $this->assertSame(AutorizacionRespuesta::PENDIENTE, $respuesta->fresh()->estado);

        $this->actingAs($admin)
            ->put(route('autorizaciones.update', $autorizacion), $this->datos($grupo, [
                'detalle' => $autorizacion->detalle,
            ]))
            ->assertRedirect();
        $this->assertSame(1, $autorizacion->fresh()->version_actual);

        $this->actingAs($admin)
            ->put(route('autorizaciones.update', $autorizacion), $this->datos($grupo, [
                'detalle' => '<p>Hola <strong>padre</strong></p><p><strong>cláusula</strong></p>',
            ]))
            ->assertRedirect();
        $this->assertSame(2, $autorizacion->fresh()->version_actual);

        $pdf = view('autorizaciones.comprobante-pdf', [
            'logoSrc' => null,
            'codigo' => 'VR-2',
            'confirmadoEn' => '03/11/2026 10:00 (hora de Perú)',
            'respuesta' => 'Autorizado',
            'alumno' => 'María López',
            'documento' => 'DNI 123',
            'padre' => 'Padre',
            'parentesco' => 'Madre',
            'titulo' => 'Salida en bote',
            'detalle' => $autorizacion->fresh()->detalle,
            'si_no_autoriza' => null,
            'version' => 2,
            'huella' => 'abc123',
            'declaracion' => Autorizacion::DECLARACION,
            'casilla' => Autorizacion::CASILLA,
        ])->render();

        $this->assertStringContainsString('<strong>cláusula</strong>', $pdf);
        $this->assertStringContainsString('Huella del texto: abc123', $pdf);
        $this->assertStringContainsString(Autorizacion::CASILLA, $pdf);
        $this->assertStringNotContainsString('<script', $pdf);
    }

    public function test_constancia_pdf_is_opened_on_the_phone_and_a_new_file_asks_again(): void
    {
        Mail::fake();
        Queue::fake();
        Storage::fake('local');

        [$admin, $padre, $grupo] = $this->viaje();
        $frases = Autorizacion::frases(Autorizacion::CONFORMIDAD, true);

        $this->actingAs($admin)->post(route('autorizaciones.store'), $this->datos($grupo, [
            'finalidad' => Autorizacion::CONFORMIDAD,
            'titulo' => 'Constancia del viaje',
        ]))->assertRedirect();

        $sinPdf = Autorizacion::query()->firstOrFail();
        $this->assertSame(Autorizacion::CONFORMIDAD, $sinPdf->finalidad);
        $this->assertNull($sinPdf->anexo_path);
        $sinPdf->delete();

        $this->actingAs($admin)->post(route('autorizaciones.store'), $this->datos($grupo, [
            'finalidad' => Autorizacion::CONFORMIDAD,
            'titulo' => 'Constancia del viaje',
            'anexo' => $this->pdfSubido('no es pdf'),
        ]))->assertSessionHasErrors('anexo');

        $this->actingAs($admin)->post(route('autorizaciones.store'), $this->datos($grupo, [
            'finalidad' => Autorizacion::CONFORMIDAD,
            'titulo' => 'Constancia del viaje',
            'detalle' => "Viaje a Punta Cana.\nDevuelven US$ 35 por el Party Boat.",
            'si_no_autoriza' => '',
            'anexo' => $this->pdfSubido("%PDF-1.4\nacta\n%%EOF\n", 'Acta_Buen_Pastor.pdf'),
        ]))->assertRedirect();

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->actingAs($admin)->post(route('autorizaciones.publicar', $autorizacion))->assertRedirect();
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();
        $sha = $autorizacion->fresh()->anexo_sha256;

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.show', $respuesta))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('autorizacion.boton_si', 'Doy mi conformidad')
                ->where('autorizacion.anexo.nombre', 'Acta_Buen_Pastor.pdf')
                ->where('autorizacion.anexo_visto', false)
            );

        $this->actingAs(User::factory()->create())
            ->get(route('mis-autorizaciones.anexo', $respuesta))
            ->assertForbidden();

        $this->actingAs($padre)
            ->postJson(route('mis-autorizaciones.codigo', $respuesta), ['channel' => 'email'])
            ->assertOk();
        $code = null;
        Mail::assertSent(AutorizacionOtpMail::class, function (AutorizacionOtpMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $this->actingAs($padre)->post(route('mis-autorizaciones.confirmar', $respuesta), [
            'decision' => 'autorizado',
            'code' => $code,
            'leyo' => true,
            'declaracion' => $frases['declaracion'],
            'casilla' => $frases['casilla'],
        ])->assertSessionHasErrors('leyo');
        $this->assertNull($respuesta->fresh()->anexo_visto_at);
        $this->assertSame(AutorizacionRespuesta::PENDIENTE, $respuesta->fresh()->estado);

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.anexo', $respuesta))
            ->assertOk();
        $this->assertNotNull($respuesta->fresh()->anexo_visto_at);
        Storage::disk('local')->assertExists($autorizacion->fresh()->anexo_path);

        $this->actingAs($padre)->post(route('mis-autorizaciones.confirmar', $respuesta), [
            'decision' => 'autorizado',
            'code' => $code,
            'leyo' => true,
            'declaracion' => $frases['declaracion'],
            'casilla' => $frases['casilla'],
        ])->assertRedirect();

        $respuesta->refresh();
        $this->assertSame('Conforme', $respuesta->etiquetaRespuesta());
        $this->assertSame($sha, $respuesta->version->anexo_sha256);

        $this->actingAs($admin)->post(route('autorizaciones.update', $autorizacion), [
            '_method' => 'put',
            ...$this->datos($grupo, [
                'finalidad' => Autorizacion::CONFORMIDAD,
                'titulo' => 'Constancia del viaje',
                'detalle' => $autorizacion->fresh()->detalle,
                'si_no_autoriza' => '',
            ]),
            'anexo' => $this->pdfSubido("%PDF-1.4\notra acta\n%%EOF\n", 'Acta_v2.pdf'),
        ])->assertRedirect();

        $this->assertSame(2, $autorizacion->fresh()->version_actual);
        $this->assertNotSame($sha, $autorizacion->fresh()->anexo_sha256);
        $this->assertSame($sha, AutorizacionVersion::query()->where('numero', 1)->value('anexo_sha256'));
    }

    public function test_eliminar_cuenta_solo_guarda_el_mensaje_y_la_aceptacion(): void
    {
        Mail::fake();
        Queue::fake();

        [$admin, $padre, $grupo, $hijo] = $this->viaje();
        $frases = Autorizacion::frases(Autorizacion::ELIMINAR_CUENTA);

        $this->actingAs($admin)->post(route('autorizaciones.store'), $this->datos($grupo, [
            'finalidad' => Autorizacion::ELIMINAR_CUENTA,
            'titulo' => 'Eliminar cuenta',
            'detalle' => 'Pedimos borrar la cuenta por privacidad.',
            'si_no_autoriza' => 'Esta frase no debe guardarse.',
            'anexo' => $this->pdfSubido("%PDF-1.4\nno va\n%%EOF\n"),
        ]))->assertRedirect();

        $autorizacion = Autorizacion::query()->firstOrFail();
        $this->assertSame(Autorizacion::ELIMINAR_CUENTA, $autorizacion->finalidad);
        $this->assertSame('', (string) $autorizacion->si_no_autoriza);
        $this->assertNull($autorizacion->anexo_path);

        $this->actingAs($admin)->post(route('autorizaciones.publicar', $autorizacion))->assertRedirect();
        $respuesta = AutorizacionRespuesta::query()->firstOrFail();

        $this->actingAs($padre)
            ->get(route('mis-autorizaciones.show', $respuesta))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('autorizacion.finalidad', Autorizacion::ELIMINAR_CUENTA)
                ->where('autorizacion.boton_si', 'Sí, aceptar eliminar cuenta')
                ->where('autorizacion.boton_confirmar', 'Confirmar eliminación')
                ->where('autorizacion.confirmacion', $frases['confirmacion'])
                ->where('autorizacion.anexo', null)
                ->where('autorizacion.hijo_nombre', $hijo->nombres)
            );

        $this->actingAs($padre)
            ->postJson(route('mis-autorizaciones.codigo', $respuesta), ['channel' => 'email'])
            ->assertOk();
        $code = null;
        Mail::assertSent(AutorizacionOtpMail::class, function (AutorizacionOtpMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $this->actingAs($padre)->post(route('mis-autorizaciones.confirmar', $respuesta), [
            'decision' => 'no_autorizado',
            'code' => $code,
            'leyo' => true,
            'declaracion' => $frases['declaracion'],
            'casilla' => $frases['casilla'],
        ])->assertSessionHasErrors('decision');

        $this->actingAs($padre)->post(route('mis-autorizaciones.confirmar', $respuesta), [
            'decision' => 'autorizado',
            'code' => $code,
            'leyo' => true,
            'declaracion' => $frases['declaracion'],
            'casilla' => $frases['casilla'],
        ])->assertRedirect(route('login'))
            ->assertSessionHas('cuenta_eliminada', true);

        $this->assertGuest();
        $respuesta->refresh();
        $this->assertSame(AutorizacionRespuesta::AUTORIZADO, $respuesta->estado);
        $this->assertSame('Aceptó eliminar la cuenta', $respuesta->etiquetaRespuesta());
        $this->assertSame('María López', $respuesta->nombre_hijo);
        $this->assertNull($respuesta->user_id);
        $this->assertNull($respuesta->hijo_id);
        $this->assertNull($padre->fresh());
        $this->assertNull($hijo->fresh());
        Queue::assertNotPushed(SendAutorizacionComprobanteJob::class);
        Queue::assertNotPushed(SendEliminacionCuentaConfirmacionJob::class);

        $aviso = WhatsAppService::mensajeAvisoEliminacion('https://ejemplo.test/solicitud');
        $this->assertStringContainsString('Sí, aceptar eliminar cuenta', $aviso);
        $this->assertStringContainsString('https://ejemplo.test/solicitud', $aviso);
        $confirmacion = WhatsAppService::mensajeConfirmacionEliminacion();
        $this->assertStringContainsString('Confirmación de eliminación de cuenta', $confirmacion);
        $this->assertStringContainsString('Estimado usuario:', $confirmacion);
        $this->assertStringContainsString('Viajes Roxana | Siempre Conectados', $confirmacion);

        Mail::assertSent(EliminacionCuentaMail::class, function (EliminacionCuentaMail $mail) {
            return $mail->tipo === 'confirmacion' && $mail->hasTo('padre@example.com');
        });
    }

    /**
     * @return array{0: User, 1: User, 2: Grupo, 3: Hijo}
     */
    private function viaje(): array
    {
        $admin = User::factory()->create(['is_admin' => true, 'rol' => 1]);
        $padre = User::factory()->create(['rol' => 1, 'email' => 'padre@example.com', 'phone' => '51987654321']);
        $hijo = Hijo::factory()->for($padre)->create(['nombres' => 'María López']);
        $paquete = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Paracas', 'activo' => true]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo A',
            'fecha_inicio' => now()->addWeek()->toDateString(),
            'fecha_fin' => now()->addWeeks(2)->toDateString(),
            'activo' => true,
        ]);
        $this->inscribir($hijo, $padre, $paquete, $grupo, null);

        return [$admin, $padre, $grupo, $hijo];
    }

    private function inscribir(Hijo $hijo, User $padre, Paquete $paquete, Grupo $grupo, ?Subgrupo $subgrupo): void
    {
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo?->id,
            'usuario_id' => $padre->id,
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
            'capacidad_maxima' => 40,
            'activo' => true,
        ]);
    }

    private function datos(Grupo $grupo, array $extra = []): array
    {
        return array_merge([
            'grupo_id' => $grupo->id,
            'subgrupo_ids' => [],
            'titulo' => 'Salida en bote',
            'detalle' => "Sábado 15, de 9:00 a.m. a 12:00 m.\nDura 3 horas. Incluye bote, chaleco y snack.\nAcompaña el coordinador del grupo.",
            'si_no_autoriza' => 'No sube al bote. Se queda con el coordinador en el hotel.',
            'fecha_limite' => now()->addDay()->format('Y-m-d\TH:i'),
        ], $extra);
    }

    private function publicar(User $admin, Grupo $grupo, ?string $limite = null, array $subgrupos = []): Autorizacion
    {
        $datos = $this->datos($grupo, array_filter([
            'fecha_limite' => $limite,
            'subgrupo_ids' => $subgrupos,
        ], fn ($valor) => $valor !== null));

        $this->actingAs($admin)->post(route('autorizaciones.store'), $datos)->assertRedirect();
        $autorizacion = Autorizacion::query()->latest('id')->firstOrFail();
        $this->actingAs($admin)->post(route('autorizaciones.publicar', $autorizacion))->assertRedirect();

        return $autorizacion->fresh();
    }

    private function confirmar(User $padre, AutorizacionRespuesta $respuesta, string $decision): void
    {
        $this->actingAs($padre)
            ->postJson(route('mis-autorizaciones.codigo', $respuesta), ['channel' => 'email'])
            ->assertOk();

        $code = null;
        Mail::assertSent(AutorizacionOtpMail::class, function (AutorizacionOtpMail $mail) use (&$code, $respuesta) {
            if (! str_contains($mail->nombreHijo, $respuesta->nombre_hijo) && $mail->nombreHijo !== $respuesta->nombre_hijo) {
                return false;
            }
            $code = $mail->code;

            return true;
        });

        $this->actingAs($padre)->post(route('mis-autorizaciones.confirmar', $respuesta), $this->payload($decision, $code))
            ->assertRedirect();
    }

    private function payload(string $decision, string $code): array
    {
        return [
            'decision' => $decision,
            'code' => $code,
            'leyo' => true,
            'declaracion' => Autorizacion::DECLARACION,
            'casilla' => Autorizacion::CASILLA,
        ];
    }

    private function pdfSubido(string $contenido, string $nombre = 'acta.pdf'): UploadedFile
    {
        $ruta = tempnam(sys_get_temp_dir(), 'acta');
        file_put_contents($ruta, $contenido);

        return new UploadedFile($ruta, $nombre, 'application/pdf', null, true);
    }
}
