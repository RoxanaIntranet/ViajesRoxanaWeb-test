<?php

namespace Tests\Feature;

use App\Models\{Grupo, Hijo, Inscripcion, Paquete, Trazabilidad, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TripCheckpointsTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_sees_only_their_childs_checkpoints_for_the_selected_trip(): void
    {
        $parent = User::factory()->create(['rol' => 1]);
        $child = Hijo::factory()->for($parent)->create();
        $package = Paquete::create(['nombre' => 'Cartagena', 'destino' => 'Cartagena', 'activo' => true]);
        $group = Grupo::create(['paquete_id' => $package->id, 'nombre' => 'Grupo demo', 'fecha_inicio' => now()->subDay(), 'fecha_fin' => now()->addDay(), 'activo' => true]);
        Inscripcion::create(['hijo_id' => $child->id, 'usuario_id' => $parent->id, 'grupo_id' => $group->id, 'paquete_id' => $package->id]);
        Trazabilidad::create(['hijo_id' => $child->id, 'grupo_id' => $group->id, 'paquete_id' => $group->paquete_id, 'descripcion' => 'Comiendo', 'simulado' => true, 'latitud' => 10.423, 'longitud' => -75.550]);
        $url = route('web.hijo.location.checkpoints', ['hijo' => $child->id, 'grupo_id' => $group->id]);
        $this->actingAs($parent)->getJson($url)->assertOk()->assertJsonCount(1, 'checkpoints')
            ->assertJsonPath('checkpoints.0.description', 'Comiendo')->assertJsonPath('checkpoints.0.simulated', true);
        $this->getJson(route('web.hijo.location.checkpoints', ['hijo' => $child->id, 'grupo_id' => 99999]))
            ->assertOk()->assertJsonPath('group.id', $group->id)->assertJsonCount(1, 'checkpoints');
        $pdfUrl = route('web.hijo.location.checkpoints.pdf', ['hijo' => $child->id, 'grupo_id' => $group->id]);
        $this->get($pdfUrl)->assertForbidden();
        $this->travel(3)->days();
        $this->get($pdfUrl)->assertOk()->assertHeader('content-type', 'application/pdf');
        $other = User::factory()->create(['rol' => 1]);
        $this->actingAs($other)->getJson($url)->assertForbidden();
        $this->get($pdfUrl)->assertForbidden();
    }
}
