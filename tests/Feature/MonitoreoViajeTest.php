<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\ContactoEmergencia;
use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcModeScan;
use App\Models\Notificacion;
use App\Models\Paquete;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\Subgrupo;
use App\Models\User;
use App\Services\NfcAutomaticModeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MonitoreoViajeTest extends TestCase
{
    use RefreshDatabase;

    public function test_un_padre_no_entra_al_monitoreo(): void
    {
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);

        $this->actingAs($padre)
            ->get(route('monitoreo.index'))
            ->assertForbidden();
    }

    public function test_el_tc_solo_ve_sus_subgrupos_en_curso(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        $otro = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [, , $propio] = $this->viajeActivo($tc);
        $this->viajeActivo($otro);

        $this->actingAs($tc)
            ->get(route('monitoreo.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Monitoreo/Index')
                ->has('subgrupos', 1)
                ->where('subgrupos.0.id', $propio->id));

        $ajeno = Subgrupo::query()->where('tc_id', $otro->id)->first();

        $this->actingAs($tc)
            ->get(route('monitoreo.show', $ajeno))
            ->assertForbidden();
    }

    public function test_el_doctor_ve_los_buses_de_su_grupo(): void
    {
        $doctor = User::factory()->create(['rol' => User::ROL_DOCTOR, 'estado' => true]);
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $grupo->update(['doctor_id' => $doctor->id]);
        $this->viajeActivo($tc);

        $this->actingAs($doctor)
            ->get(route('monitoreo.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Monitoreo/Index')
                ->has('subgrupos', 1)
                ->where('subgrupos.0.id', $subgrupo->id));
    }

    public function test_marcar_presencia_y_volver_a_sin_confirmar(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        $ajeno = Hijo::factory()->for($padre, 'user')->create();

        $this->actingAs($tc)
            ->patch(route('monitoreo.presencia', $subgrupo), [
                'tipo' => 'hijo',
                'id' => $hijo->id,
                'estado' => PresenciaViaje::ASISTIO,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('presencias_viaje', [
            'subgrupo_id' => $subgrupo->id,
            'hijo_id' => $hijo->id,
            'estado' => PresenciaViaje::ASISTIO,
            'user_id' => $tc->id,
        ]);

        $this->actingAs($tc)
            ->from(route('monitoreo.show', $subgrupo))
            ->patch(route('monitoreo.presencia', $subgrupo), [
                'tipo' => 'hijo',
                'id' => $ajeno->id,
                'estado' => PresenciaViaje::ASISTIO,
            ])
            ->assertSessionHasErrors('presencia');

        $this->actingAs($tc)
            ->patch(route('monitoreo.presencia', $subgrupo), [
                'tipo' => 'hijo',
                'id' => $hijo->id,
                'estado' => PresenciaViaje::SIN_CONFIRMAR,
            ])
            ->assertRedirect();

        $this->assertDatabaseMissing('presencias_viaje', [
            'hijo_id' => $hijo->id,
        ]);
    }

    public function test_limpiar_asistencia_borra_el_dia_de_ese_bus(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        $otro = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        [, , $ajeno] = $this->viajeActivo($otro);
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        $inscripcion = Inscripcion::query()->where('hijo_id', $hijo->id)->first();
        $inscripcion->update(['trip_attendance_status' => Inscripcion::NO_ASISTE_VIAJE]);
        PresenciaViaje::registrar($subgrupo->id, $hijo->id, null, PresenciaViaje::ASISTIO, $tc->id);
        PresenciaViaje::registrar($ajeno->id, $hijo->id, null, PresenciaViaje::FALTO, $otro->id);

        $this->actingAs($tc)
            ->delete(route('monitoreo.presencia.limpiar', $subgrupo))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertDatabaseMissing('presencias_viaje', [
            'subgrupo_id' => $subgrupo->id,
            'hijo_id' => $hijo->id,
        ]);
        $this->assertDatabaseHas('presencias_viaje', [
            'subgrupo_id' => $ajeno->id,
            'hijo_id' => $hijo->id,
            'estado' => PresenciaViaje::FALTO,
        ]);
        $this->assertSame(Inscripcion::NO_ASISTE_VIAJE, $inscripcion->fresh()->trip_attendance_status);
    }

    public function test_la_lista_muestra_el_parte_al_padre_la_salud_y_cubre_hermanos(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        $ana = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Ana López']);
        $luis = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Luis López']);
        $this->inscribir($ana, $padre, $paquete, $grupo, $subgrupo);
        $this->inscribir($luis, $padre, $paquete, $grupo, $subgrupo);

        SaludFicha::create([
            'hijo_id' => $ana->id,
            'tratamientos_actuales' => [
                ['condicion_medica' => 'Asma', 'medicamento' => 'Salbutamol'],
            ],
            'porcentaje_salud' => 80,
        ]);

        ContactoEmergencia::create([
            'hijo_id' => $ana->id,
            'nombre' => 'Abuela',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '51911111111',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);

        Notificacion::create([
            'hijo_id' => $ana->id,
            'user_id' => $padre->id,
            'mensaje' => 'Ya salimos del colegio',
            'celular' => '51987654321',
            'estado' => 'enviado',
            'contexto' => 'trazabilidad',
            'destinatario' => 'padre',
            'subgrupo_id' => $subgrupo->id,
            'hijos_ids' => [$ana->id, $luis->id],
        ]);

        Notificacion::create([
            'hijo_id' => $ana->id,
            'user_id' => $padre->id,
            'mensaje' => 'Sesión de fotos',
            'celular' => '51900000000',
            'estado' => 'enviado',
            'contexto' => 'mensaje-alumno',
            'destinatario' => 'alumno',
            'subgrupo_id' => $subgrupo->id,
            'hijos_ids' => [$ana->id],
        ]);

        $this->actingAs($tc)
            ->get(route('monitoreo.show', $subgrupo))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Monitoreo/Show')
                ->where('alumnos', function ($alumnos) {
                    $porNombre = collect($alumnos)->keyBy('nombre');
                    $ana = $porNombre->get('Ana López');
                    $luis = $porNombre->get('Luis López');

                    return $ana
                        && $ana['padre']['estado'] === 'enviado'
                        && $ana['ultimo_padre']['mensaje'] === 'Ya salimos del colegio'
                        && $ana['salud']['etiquetas'] === ['Asma']
                        && $ana['emergencia_resumen'] === 'sin_enviar'
                        && $luis
                        && $luis['padre']['estado'] === 'enviado'
                        && $luis['salud']['alerta'] === false;
                }));
    }

    public function test_enviar_whatsapp_desde_la_ficha_marca_que_asistio(): void
    {
        config(['services.whatsapp.token' => null]);
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'token' => 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        ]);
        $aviso = [
            'mensaje' => 'Ya estamos en el bus',
            'url_mapa' => 'https://maps.example.com/bus',
        ];

        $this->actingAs($padre)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), $aviso)
            ->assertForbidden();

        $this->assertDatabaseMissing('presencias_viaje', [
            'hijo_id' => $hijo->id,
        ]);

        $this->actingAs($tc)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), $aviso)
            ->assertOk();

        $this->assertDatabaseHas('presencias_viaje', [
            'hijo_id' => $hijo->id,
            'subgrupo_id' => $subgrupo->id,
            'estado' => PresenciaViaje::ASISTIO,
            'user_id' => $tc->id,
        ]);
    }

    public function test_escanear_la_pulsera_con_modo_activo_marca_asistencia_y_el_aviso_del_subgrupo(): void
    {
        Bus::fake();
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'phone' => '51987654321',
            'estado' => true,
        ]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        $pulsera = PulseraNfc::factory()->asignada()->create(['hijo_id' => $hijo->id]);
        $maleta = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $item = GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => today()->toDateString(),
            'hora' => '08:00:00',
            'mensaje' => 'Ya salimos',
        ]);
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $subgrupo->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => 'child',
            'user_id' => $tc->id,
        ]);

        $resultado = app(NfcAutomaticModeService::class)->handle($pulsera, $tc);

        $this->assertSame('queued', $resultado['status']);
        $this->assertDatabaseHas('presencias_viaje', [
            'hijo_id' => $hijo->id,
            'subgrupo_id' => $subgrupo->id,
            'estado' => PresenciaViaje::ASISTIO,
            'user_id' => $tc->id,
        ]);
        $this->assertDatabaseHas('notificaciones', [
            'hijo_id' => $hijo->id,
            'subgrupo_id' => $subgrupo->id,
            'contexto' => 'ficha-publica-nfc',
            'destinatario' => 'padre',
            'estado' => 'encolado',
        ]);

        $this->actingAs($tc)
            ->get(route('monitoreo.show', $subgrupo))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('alumnos.0.presencia', PresenciaViaje::ASISTIO)
                ->where('alumnos.0.presencia_guardada', true)
                ->where('alumnos.0.padre.estado', 'encolado'));

        NfcModeScan::query()->where('hijo_id', $hijo->id)->delete();
        PresenciaViaje::query()->where('hijo_id', $hijo->id)->delete();
        Cache::flush();
        app(NfcAutomaticModeService::class)->handle($maleta, $tc);

        $this->assertDatabaseMissing('presencias_viaje', [
            'hijo_id' => $hijo->id,
        ]);
    }

    public function test_quien_no_asiste_al_viaje_aparece_como_no_asistio_sin_fila_del_dia(): void
    {
        $tc = User::factory()->create(['rol' => User::ROL_TC, 'estado' => true]);
        [$paquete, $grupo, $subgrupo] = $this->viajeActivo($tc);
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $this->inscribir($hijo, $padre, $paquete, $grupo, $subgrupo);
        Inscripcion::query()->where('hijo_id', $hijo->id)->update([
            'trip_attendance_status' => Inscripcion::NO_ASISTE_VIAJE,
        ]);

        $this->actingAs($tc)
            ->get(route('monitoreo.show', $subgrupo))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('alumnos.0.presencia', PresenciaViaje::NO_ASISTIO)
                ->where('alumnos.0.presencia_guardada', false)
                ->where('alumnos.0.ausente_viaje', true));

        $this->assertDatabaseMissing('presencias_viaje', [
            'hijo_id' => $hijo->id,
        ]);
    }

    public function test_el_job_cierra_el_aviso_encolado_sin_duplicar_la_fila(): void
    {
        config(['services.whatsapp.token' => null]);
        $padre = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        $hijo = Hijo::factory()->for($padre, 'user')->create();
        $notificacion = Notificacion::create([
            'hijo_id' => $hijo->id,
            'user_id' => $padre->id,
            'mensaje' => 'Ya estamos a bordo',
            'celular' => '51987654321',
            'estado' => 'encolado',
            'contexto' => 'trazabilidad',
            'destinatario' => 'padre',
            'hijos_ids' => [$hijo->id],
        ]);

        (new SendTrazabilidadWhatsAppJob(
            $hijo->id,
            $padre->id,
            '51987654321',
            'Ya estamos a bordo',
            'Hola plantilla',
            'trazabilidad',
            $notificacion->id,
        ))->handle();

        $this->assertSame(1, Notificacion::query()->count());
        $this->assertSame('fallo', $notificacion->fresh()->estado);
    }

    /**
     * @return array{0: Paquete, 1: Grupo, 2: Subgrupo}
     */
    private function viajeActivo(User $tc): array
    {
        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar '.$tc->id,
            'destino' => 'Lunahuana',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Promoción '.$tc->id,
            'fecha_inicio' => now()->toDateString(),
            'fecha_fin' => now()->addDays(2)->toDateString(),
            'capacidad' => 40,
            'activo' => true,
            'ver_fichas' => true,
        ]);

        $subgrupo = Subgrupo::create([
            'grupo_id' => $grupo->id,
            'tc_id' => $tc->id,
            'nombre' => 'Bus '.$tc->id,
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => 40,
            'activo' => true,
        ]);

        return [$paquete, $grupo, $subgrupo];
    }

    private function inscribir(Hijo $hijo, User $padre, Paquete $paquete, Grupo $grupo, Subgrupo $subgrupo): void
    {
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'subgrupo_id' => $subgrupo->id,
            'usuario_id' => $padre->id,
        ]);
    }
}
