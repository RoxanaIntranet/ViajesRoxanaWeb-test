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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OperationalPreassignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_preassign_pending_participant_and_it_consumes_capacity(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo, capacidad: 1);
        $primero = $this->participante($paquete, $grupo, '70000001');
        $segundo = $this->participante($paquete, $grupo, '70000002');

        $this->actingAs($admin)
            ->post(route('subgrupos.assign-inscripciones', $subgrupo), [
                'participante_ids' => [$primero->id],
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertSame($subgrupo->id, $primero->fresh()->subgrupo_id);
        $this->assertSame(1, $subgrupo->fresh()->ocupacionOperativa());

        $this->actingAs($admin)
            ->post(route('subgrupos.assign-inscripciones', $subgrupo), [
                'participante_ids' => [$segundo->id],
            ])
            ->assertSessionHasErrors('participante_ids');

        $this->assertNull($segundo->fresh()->subgrupo_id);
    }

    public function test_linking_inherits_subgroup_and_transfers_nfc_to_child(): void
    {
        Bus::fake();

        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000003', $subgrupo);
        $pulsera = $this->pulsera(['participante_id' => $participante->id]);

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                'doc_tipo' => 'DNI',
                'doc_numero' => $participante->doc_numero,
                'fecha_nacimiento' => '2012-09-29',
            ])
            ->assertCreated();

        $hijo = Hijo::query()->where('doc_numero', $participante->doc_numero)->firstOrFail();

        $this->assertDatabaseHas('inscripciones', [
            'id' => $participante->fresh()->inscripcion_id,
            'hijo_id' => $hijo->id,
            'subgrupo_id' => $subgrupo->id,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulsera->id,
            'hijo_id' => $hijo->id,
            'participante_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $this->assertSame(1, $subgrupo->fresh()->ocupacionOperativa());
    }

    public function test_linking_transfers_luggage_nfc_without_changing_token(): void
    {
        Bus::fake();
        Storage::fake('public');

        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000013', $subgrupo);
        $pulseraAlumno = $this->pulsera(['participante_id' => $participante->id]);
        $pulseraMaleta = $this->pulsera([
            'participante_id' => $participante->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'equipaje_id' => null,
        ]);

        $this->actingAs($parent)
            ->postJson(route('hijos.vincular-preinscripcion'), [
                'participante_id' => $participante->id,
                'doc_tipo' => 'DNI',
                'doc_numero' => $participante->doc_numero,
                'fecha_nacimiento' => '2012-09-29',
            ])
            ->assertCreated();

        $hijo = Hijo::query()->where('doc_numero', $participante->doc_numero)->firstOrFail();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraAlumno->id,
            'hijo_id' => $hijo->id,
            'participante_id' => null,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'token' => $pulseraAlumno->token,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'hijo_id' => $hijo->id,
            'participante_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'token' => $pulseraMaleta->token,
            'equipaje_id' => null,
        ]);

        // La cabina no debe impedir que la etiqueta anticipada se una a la bodega.
        Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_CABINA]);

        $this->actingAs($parent)
            ->post(route('equipaje.store'), [
                'hijo_id' => $hijo->id,
                'conformidad' => true,
                'maletas' => [[
                    'tip_maleta' => Equipaje::TIPO_BODEGA,
                    'caracteristicas' => 'Maleta negra de bodega con cinta roja en el asa.',
                    'estado_maleta' => 'sin_danos',
                    'images' => UploadedFile::fake()->image('bodega.jpg'),
                    'tiene_comprobante' => 'no',
                ]],
            ])
            ->assertSessionHasNoErrors();

        $equipajeBodega = $hijo->equipajes()
            ->where('tip_maleta', Equipaje::TIPO_BODEGA)
            ->firstOrFail();

        $this->assertSame($equipajeBodega->id, $pulseraMaleta->fresh()->equipaje_id);
    }

    public function test_pending_preassignment_blocks_legacy_inscription_from_overfilling_subgroup(): void
    {
        $admin = $this->admin();
        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo, capacidad: 1);
        $this->participante($paquete, $grupo, '70000006', $subgrupo);
        $hijo = Hijo::factory()->for($parent, 'user')->create();
        $inscripcion = Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $parent->id,
        ]);

        $this->actingAs($admin)
            ->patch(route('inscripciones.update-subgrupo', $inscripcion), [
                'subgrupo_id' => $subgrupo->id,
            ])
            ->assertSessionHasErrors('subgrupo_id');

        $this->assertNull($inscripcion->fresh()->subgrupo_id);
    }

    public function test_pending_participant_nfc_exposes_only_operational_profile(): void
    {
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000004', $subgrupo);
        $pulsera = $this->pulsera(['participante_id' => $participante->id]);

        $this->get(route('ficha-publica.show', $pulsera->token))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('disponible', true)
                ->where('vinculacion_pendiente', true)
                ->where('ficha.nombre_completo', $participante->nombres)
                ->where('ficha.telefonos_emergencia', [])
                ->where('ficha.salud', null)
                ->where('ficha.nutricion', null)
                ->where('ficha.viaje.subgrupo_nombre', $subgrupo->nombre)
            );
    }

    public function test_check_in_assigns_subgroup_and_available_bracelet_in_one_request(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000005');
        $pulsera = $this->pulsera([
            'participante_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_id' => $pulsera->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('participantes', [
            'id' => $participante->id,
            'subgrupo_id' => $subgrupo->id,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulsera->id,
            'participante_id' => $participante->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_check_in_assigns_luggage_nfc_without_waiting_for_equipaje(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000014');
        $pulseraMaleta = $this->pulsera([
            'participante_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_maleta_id' => $pulseraMaleta->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'participante_id' => $participante->id,
            'hijo_id' => null,
            'equipaje_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_check_in_rejects_second_luggage_nfc_when_student_bracelet_is_resent(): void
    {
        $admin = $this->admin();
        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000016', $subgrupo);
        $hijo = Hijo::factory()->for($parent, 'user')->create();
        $inscripcion = Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $parent->id,
            'subgrupo_id' => $subgrupo->id,
        ]);
        $participante->update([
            'estado' => Participante::ESTADO_VINCULADO,
            'hijo_id' => $hijo->id,
            'usuario_id' => $parent->id,
            'inscripcion_id' => $inscripcion->id,
        ]);

        $pulseraAlumno = $this->pulsera(['hijo_id' => $hijo->id]);
        $pulseraMaletaActual = $this->pulsera([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $pulseraMaletaNueva = $this->pulsera([
            'participante_id' => null,
            'hijo_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_id' => $pulseraAlumno->id,
                'pulsera_maleta_id' => $pulseraMaletaNueva->id,
            ])
            ->assertSessionHasErrors('pulsera_maleta_id');

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraAlumno->id,
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaletaActual->id,
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaletaNueva->id,
            'hijo_id' => null,
            'participante_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }

    public function test_check_in_can_replace_linked_student_bracelet_without_releasing_luggage(): void
    {
        $admin = $this->admin();
        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000017', $subgrupo);
        $hijo = Hijo::factory()->for($parent, 'user')->create();
        $inscripcion = Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $parent->id,
            'subgrupo_id' => $subgrupo->id,
        ]);
        $participante->update([
            'estado' => Participante::ESTADO_VINCULADO,
            'hijo_id' => $hijo->id,
            'usuario_id' => $parent->id,
            'inscripcion_id' => $inscripcion->id,
        ]);

        $pulseraAlumnoActual = $this->pulsera(['hijo_id' => $hijo->id]);
        $pulseraMaleta = $this->pulsera([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $pulseraAlumnoNueva = $this->pulsera([
            'participante_id' => null,
            'hijo_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_id' => $pulseraAlumnoNueva->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraAlumnoActual->id,
            'hijo_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraAlumnoNueva->id,
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_assigning_student_bracelet_does_not_release_luggage_nfc(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000015');
        $pulseraMaleta = $this->pulsera([
            'participante_id' => $participante->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
        ]);
        $pulseraAlumno = $this->pulsera([
            'participante_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_id' => $pulseraAlumno->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'participante_id' => $participante->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraAlumno->id,
            'participante_id' => $participante->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_check_in_updates_linked_inscription_and_participant_mirror(): void
    {
        $admin = $this->admin();
        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000008');
        $hijo = Hijo::factory()->for($parent, 'user')->create();
        $inscripcion = Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $parent->id,
        ]);
        $participante->update([
            'estado' => Participante::ESTADO_VINCULADO,
            'hijo_id' => $hijo->id,
            'usuario_id' => $parent->id,
            'inscripcion_id' => $inscripcion->id,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertSame($subgrupo->id, $inscripcion->fresh()->subgrupo_id);
        $this->assertSame($subgrupo->id, $participante->fresh()->subgrupo_id);
    }

    public function test_check_in_rejects_cancelled_participant_even_by_direct_request(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000009');
        $participante->update(['estado' => Participante::ESTADO_CANCELADO]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
            ])
            ->assertSessionHasErrors('subgrupo_id');

        $this->assertNull($participante->fresh()->subgrupo_id);
    }

    public function test_check_in_search_only_offers_hold_luggage_for_nfc(): void
    {
        $admin = $this->admin();
        [$participante, $hijo] = $this->alumnoVinculado('70000021');
        Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'num_etiqueta' => 'AZUL',
        ]);
        Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_CABINA,
            'num_etiqueta' => 'MF-01',
        ]);
        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', [
                'assign' => 1,
                'assign_search' => $participante->doc_numero,
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PulseraNfc/Index')
                ->has('checkIn.participantes', 1)
                ->has('checkIn.participantes.0.hijo.equipajes', 1)
                ->where('checkIn.participantes.0.hijo.equipajes.0.tip_maleta', Equipaje::TIPO_BODEGA)
                ->where('checkIn.participantes.0.hijo.equipajes.0.num_etiqueta', 'AZUL')
            );
    }

    public function test_check_in_links_registered_luggage_when_admin_chooses_it(): void
    {
        $admin = $this->admin();
        [$participante, $hijo, $subgrupo] = $this->alumnoVinculado('70000018');
        $equipaje = Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'num_etiqueta' => 'AZUL',
        ]);
        $pulseraMaleta = $this->pulsera([
            'participante_id' => null,
            'hijo_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_maleta_id' => $pulseraMaleta->id,
                'equipaje_id' => $equipaje->id,
            ])
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'hijo_id' => $hijo->id,
            'equipaje_id' => $equipaje->id,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_check_in_rejects_luggage_that_belongs_to_another_student(): void
    {
        $admin = $this->admin();
        [$participante, , $subgrupo] = $this->alumnoVinculado('70000019');
        $ajena = Equipaje::factory()->create();
        $pulseraMaleta = $this->pulsera([
            'participante_id' => null,
            'hijo_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_maleta_id' => $pulseraMaleta->id,
                'equipaje_id' => $ajena->id,
            ])
            ->assertSessionHasErrors('equipaje_id');

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'hijo_id' => null,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }

    public function test_check_in_rejects_luggage_link_while_participant_is_pending(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, '70000020');
        $equipaje = Equipaje::factory()->create();
        $pulseraMaleta = $this->pulsera([
            'participante_id' => null,
            'tipo' => PulseraNfc::TIPO_MALETA,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->actingAs($admin)
            ->patch(route('check-in.update', $participante), [
                'subgrupo_id' => $subgrupo->id,
                'pulsera_maleta_id' => $pulseraMaleta->id,
                'equipaje_id' => $equipaje->id,
            ])
            ->assertSessionHasErrors('equipaje_id');

        $this->assertNull($participante->fresh()->subgrupo_id);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulseraMaleta->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }

    public function test_deleting_pending_participant_releases_its_bracelet(): void
    {
        $admin = $this->admin();
        [$paquete, $grupo] = $this->viaje();
        $participante = $this->participante($paquete, $grupo, '70000007');
        $pulsera = $this->pulsera(['participante_id' => $participante->id]);

        $this->actingAs($admin)
            ->delete(route('grupos.participantes.destroy', [$grupo, $participante]))
            ->assertSessionDoesntHaveErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $pulsera->id,
            'participante_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }

    private function admin(): User
    {
        return User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
            'estado' => true,
        ]);
    }

    private function viaje(): array
    {
        $paquete = Paquete::create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Promoción 2026',
            'fecha_inicio' => now()->addMonth()->toDateString(),
            'fecha_fin' => now()->addMonth()->addDays(5)->toDateString(),
            'capacidad' => 20,
            'activo' => true,
        ]);

        return [$paquete, $grupo];
    }

    private function subgrupo(Grupo $grupo, int $capacidad = 10): Subgrupo
    {
        return Subgrupo::create([
            'grupo_id' => $grupo->id,
            'nombre' => 'Bus 1',
            'tipo_encargado_principal' => 'otro',
            'nombre_encargado_principal' => 'Coordinador',
            'celular_encargado_principal' => '999999999',
            'capacidad_maxima' => $capacidad,
            'activo' => true,
        ]);
    }

    private function participante(
        Paquete $paquete,
        Grupo $grupo,
        string $documento,
        ?Subgrupo $subgrupo = null
    ): Participante {
        return Participante::create([
            'grupo_id' => $grupo->id,
            'paquete_id' => $paquete->id,
            'subgrupo_id' => $subgrupo?->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $documento,
            'nombres' => 'Alumno '.$documento,
            'fecha_nacimiento' => '2012-09-29',
            'estado' => Participante::ESTADO_PENDIENTE,
        ]);
    }

    /**
     * @return array{0: Participante, 1: Hijo, 2: Subgrupo}
     */
    private function alumnoVinculado(string $documento): array
    {
        $parent = User::factory()->create(['rol' => User::ROL_PADRE, 'estado' => true]);
        [$paquete, $grupo] = $this->viaje();
        $subgrupo = $this->subgrupo($grupo);
        $participante = $this->participante($paquete, $grupo, $documento, $subgrupo);
        $hijo = Hijo::factory()->for($parent, 'user')->create();
        $inscripcion = Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $parent->id,
            'subgrupo_id' => $subgrupo->id,
        ]);
        $participante->update([
            'estado' => Participante::ESTADO_VINCULADO,
            'hijo_id' => $hijo->id,
            'usuario_id' => $parent->id,
            'inscripcion_id' => $inscripcion->id,
        ]);

        return [$participante, $hijo, $subgrupo];
    }

    private function pulsera(array $attributes): PulseraNfc
    {
        return PulseraNfc::create([
            'nombre' => 'Correa',
            'token' => strtoupper(str_replace('-', '', fake()->uuid())),
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
            ...$attributes,
        ]);
    }
}
