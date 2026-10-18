<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Paquete;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ParticipanteAutoAsignacionPulserasTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_assign_available_bracelets_to_participants_without_one(): void
    {
        [$paquete, $grupo] = $this->viaje();
        $conPulsera = $this->participante($paquete, $grupo, '70000101');
        $sinPulsera = $this->participante($paquete, $grupo, '70000102');
        $asignada = $this->pulsera([
            'participante_id' => $conPulsera->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $disponible = $this->pulsera();

        $this->actingAs($this->admin())
            ->post(route('grupos.participantes.auto-asignar-pulseras', $grupo))
            ->assertRedirect()
            ->assertSessionHas('success', 'Se vinculó 1 pulsera NFC correctamente.');

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $asignada->id,
            'participante_id' => $conPulsera->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $disponible->id,
            'participante_id' => $sinPulsera->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    public function test_it_does_not_assign_any_bracelet_when_inventory_is_insufficient(): void
    {
        [$paquete, $grupo] = $this->viaje();
        $this->participante($paquete, $grupo, '70000103');
        $this->participante($paquete, $grupo, '70000104');
        $disponible = $this->pulsera();

        $this->actingAs($this->admin())
            ->post(route('grupos.participantes.auto-asignar-pulseras', $grupo))
            ->assertRedirect()
            ->assertSessionHas('error', function (string $mensaje) {
                return str_contains($mensaje, 'Registre más fichas NFC primero.');
            });

        $this->assertDatabaseHas('pulseras_nfc', [
            'id' => $disponible->id,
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

    /** @return array{0: Paquete, 1: Grupo} */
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

    private function participante(Paquete $paquete, Grupo $grupo, string $documento): Participante
    {
        return Participante::create([
            'grupo_id' => $grupo->id,
            'paquete_id' => $paquete->id,
            'doc_tipo' => 'DNI',
            'doc_numero' => $documento,
            'nombres' => 'Alumno '.$documento,
            'fecha_nacimiento' => '2012-09-29',
            'estado' => Participante::ESTADO_PENDIENTE,
        ]);
    }

    private function pulsera(array $attributes = []): PulseraNfc
    {
        return PulseraNfc::create([
            'nombre' => 'Pulsera disponible',
            'token' => strtoupper(str_replace('-', '', fake()->uuid())),
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
            'participante_id' => null,
            'hijo_id' => null,
            ...$attributes,
        ]);
    }
}
