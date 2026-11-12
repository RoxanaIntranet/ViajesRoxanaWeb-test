<?php

namespace Tests\Feature;

use App\Models\{Grupo, GrupoItinerario, Paquete, Participante, Subgrupo, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EncargadoDashboardTest extends TestCase
{
    use RefreshDatabase;

    private function scenario(): array
    {
        $user = User::factory()->create(['rol' => 5, 'is_admin' => false, 'estado' => true]);
        $paquete = Paquete::create(['nombre' => 'Escolar', 'destino' => 'Cusco', 'activo' => true]);
        $grupo = Grupo::create(['paquete_id' => $paquete->id, 'nombre' => 'Colegio', 'capacidad' => 20, 'activo' => true, 'fecha_inicio' => now(), 'fecha_fin' => now()->addDays(3)]);
        $subgrupo = Subgrupo::create(['grupo_id' => $grupo->id, 'encargado_id' => $user->id, 'nombre' => 'A', 'tipo_encargado_principal' => 'otro', 'nombre_encargado_principal' => $user->name, 'celular_encargado_principal' => '999999999', 'capacidad_maxima' => 10, 'activo' => true]);
        $alumno = Participante::create(['grupo_id' => $grupo->id, 'paquete_id' => $paquete->id, 'subgrupo_id' => $subgrupo->id, 'nombres' => 'Ana', 'doc_numero' => '12345678', 'estado' => 'pendiente']);
        return [$user, $subgrupo, $alumno];
    }

    public function test_only_assigned_subgroups_are_visible_and_other_roles_are_denied(): void
    {
        [$user, $subgrupo] = $this->scenario();
        $this->actingAs($user)->get(route('dashboard-encargado'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('EncargadoDashboard/Index')->has('subgrupos', 1)->has('subgrupos.0.alumnos', 1));
        $other = User::factory()->create(['rol' => 5, 'estado' => true]);
        $this->actingAs($other)->get(route('dashboard-encargado'))->assertInertia(fn (Assert $page) => $page->has('subgrupos', 0));
        $this->actingAs(User::factory()->create(['rol' => 1]))->get(route('dashboard-encargado'))->assertForbidden();
    }

    public function test_removal_is_audited_and_preserves_the_participant(): void
    {
        [$user, $subgrupo, $alumno] = $this->scenario();
        $this->actingAs($user)->post(route('encargado.registros.store', $subgrupo), ['tipo' => 'participante', 'alumno_id' => $alumno->id, 'estado' => 'retirado', 'observacion' => 'Cambio de subgrupo'])->assertSessionHasNoErrors();
        $this->assertNull($alumno->fresh()->subgrupo_id);
        $this->assertDatabaseHas('encargado_registros', ['participante_id' => $alumno->id, 'estado' => 'retirado', 'usuario_id' => $user->id]);
    }

    public function test_other_encargado_cannot_write_and_activity_is_required(): void
    {
        [$user, $subgrupo, $alumno] = $this->scenario();
        $data = ['tipo' => 'participante', 'alumno_id' => $alumno->id, 'estado' => 'viajo'];
        $this->actingAs(User::factory()->create(['rol' => 5, 'estado' => true]))->post(route('encargado.registros.store', $subgrupo), $data)->assertForbidden();
        $this->actingAs($user)->post(route('encargado.registros.store', $subgrupo), array_merge($data, ['estado' => 'no_asistio', 'observacion' => 'Descanso']))->assertSessionHasErrors('actividad_id');
        $this->assertDatabaseCount('encargado_registros', 0);
    }

    public function test_attendance_corrections_keep_history(): void
    {
        [$user, $subgrupo, $alumno] = $this->scenario();
        $actividad = GrupoItinerario::create(['grupo_id' => $subgrupo->grupo_id, 'fecha' => now(), 'hora' => '10:00', 'titulo' => 'Visita', 'mensaje' => 'Visita', 'visibility' => 'child']);
        foreach (['no_asistio', 'asistio'] as $estado) {
            $this->actingAs($user)->post(route('encargado.registros.store', $subgrupo), ['tipo' => 'participante', 'alumno_id' => $alumno->id, 'estado' => $estado, 'actividad_id' => $actividad->id, 'observacion' => 'Confirmado'])->assertSessionHasNoErrors();
        }
        $this->assertDatabaseCount('encargado_registros', 2);
    }

    public function test_admin_can_assign_account_but_not_a_parent_account(): void
    {
        [$user, $subgrupo] = $this->scenario();
        $data = ['grupo_id' => $subgrupo->grupo_id, 'nombre' => 'B', 'capacidad_maxima' => 5, 'encargado_id' => $user->id];
        $this->actingAs(User::factory()->create(['rol' => 2, 'is_admin' => true]))->post(route('subgrupos.store'), $data)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('subgrupos', ['nombre' => 'B', 'encargado_id' => $user->id]);
        $data['encargado_id'] = User::factory()->create(['rol' => 1])->id;
        $this->post(route('subgrupos.store'), $data)->assertSessionHasErrors('encargado_id');
    }

    public function test_admin_can_create_and_edit_an_encargado(): void
    {
        $admin = User::factory()->create(['rol' => 2, 'is_admin' => true]);
        $data = ['name' => 'Encargada Ana', 'email' => 'encargada@example.com', 'phone' => '999123456',
            'tipo_doc' => 1, 'dni' => '98765432', 'rol' => 5, 'estado' => true,
            'password' => 'Password123!', 'password_confirmation' => 'Password123!'];
        $this->actingAs($admin)->post(route('users.store'), $data)->assertSessionHasNoErrors()->assertRedirect(route('users.index'));
        $user = User::where('email', $data['email'])->firstOrFail();
        $this->assertTrue($user->isEncargado());
        $this->assertFalse($user->is_admin);
        $data['name'] = 'Encargada actualizada';
        unset($data['password'], $data['password_confirmation']);
        $this->put(route('users.update', $user), $data)->assertSessionHasNoErrors();
        $this->assertSame('Encargada actualizada', $user->fresh()->name);
    }

    public function test_cannot_register_students_or_activities_from_other_groups(): void
    {
        [$user, $subgrupo, $alumno] = $this->scenario();
        [, $otherSubgrupo, $otherAlumno] = $this->scenario();
        $data = ['tipo' => 'participante', 'alumno_id' => $otherAlumno->id, 'estado' => 'viajo'];
        $this->actingAs($user)->post(route('encargado.registros.store', $subgrupo), $data)->assertNotFound();
        $actividad = GrupoItinerario::create(['grupo_id' => $otherSubgrupo->grupo_id, 'fecha' => now(), 'hora' => '10:00', 'titulo' => 'Otra visita', 'mensaje' => 'Visita', 'visibility' => 'child']);
        $this->post(route('encargado.registros.store', $subgrupo), array_merge($data, [
            'alumno_id' => $alumno->id, 'estado' => 'asistio', 'actividad_id' => $actividad->id,
        ]))->assertSessionHasErrors('actividad_id');
        $this->assertDatabaseCount('encargado_registros', 0);
    }

    public function test_inactive_encargado_cannot_access_dashboard(): void
    {
        [$user] = $this->scenario();
        $user->update(['estado' => false]);
        $this->actingAs($user)->get(route('dashboard-encargado'))->assertForbidden();
    }
}
