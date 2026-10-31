<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\NfcAvisoSubgrupo;
use App\Models\Paquete;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TcDashboardModeStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_tc_dashboard_shows_only_the_live_notice_of_their_subgroups(): void
    {
        $tc = User::factory()->create([
            'rol' => User::ROL_TC,
            'is_admin' => false,
            'email_verified_at' => now(),
        ]);
        $otro = User::factory()->create(['rol' => User::ROL_TC, 'is_admin' => false]);
        $paquete = Paquete::create(['nombre' => 'Viaje', 'destino' => 'Cusco', 'activo' => true]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Grupo',
            'activo' => true,
            'fecha_inicio' => today(),
            'fecha_fin' => today()->addDays(2),
        ]);
        $mio = $this->subgrupo($grupo, 'Bus norte', $tc->id);
        $ajeno = $this->subgrupo($grupo, 'Bus sur', $otro->id);
        $mioItem = $this->itinerario($grupo, 'Llegamos al hotel');
        $ajenoItem = $this->itinerario($grupo, 'Salimos al museo');
        $aviso = NfcAvisoSubgrupo::create([
            'subgrupo_id' => $mio->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $mioItem->id,
            'visibility' => 'child',
        ]);
        NfcAvisoSubgrupo::create([
            'subgrupo_id' => $ajeno->id,
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $ajenoItem->id,
            'visibility' => 'child',
        ]);

        $this->actingAs($tc)->get(route('dashboard-tc'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('TcDashboard/TcDashboard')
                ->has('avisos', 1)
                ->where('avisos.0.id', $aviso->id)
                ->where('avisos.0.name', $mioItem->etiquetaCorta())
                ->where('avisos.0.subgrupo', 'Bus norte')
                ->where('avisos.0.visibility', 'child')
            );
    }

    private function subgrupo(Grupo $grupo, string $nombre, int $tcId): Subgrupo
    {
        return Subgrupo::create([
            'grupo_id' => $grupo->id,
            'tc_id' => $tcId,
            'nombre' => $nombre,
            'tipo_encargado_principal' => 'padre',
            'nombre_encargado_principal' => 'Encargado',
            'celular_encargado_principal' => '987654321',
            'capacidad_maxima' => 10,
            'activo' => true,
        ]);
    }

    private function itinerario(Grupo $grupo, string $mensaje): GrupoItinerario
    {
        return GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => today()->toDateString(),
            'hora' => '08:00:00',
            'mensaje' => $mensaje,
        ]);
    }
}
