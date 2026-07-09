<?php

namespace Tests\Feature;

use App\Models\Hijo;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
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
        if (Schema::hasTable('pulseras_nfc')) {
            return;
        }

        $paths = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/2025_08_20_222336_create_hijos_table.php',
            'database/migrations/2025_09_15_120000_add_password_hijo_to_hijos_table.php',
            'database/migrations/2025_10_04_003239_add_ver_fichas_to_hijos_table.php',
            'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
        ];

        foreach ($paths as $path) {
            Artisan::call('migrate', ['--path' => $path, '--force' => true]);
        }

        $this->ensureHijoRelatedTables();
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
        return User::factory()->create(['is_admin' => false]);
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

    public function test_parent_can_store_hijo(): void
    {
        $parent = $this->parentUser();

        $docNumero = (string) fake()->unique()->numerify('##########');

        $this->actingAs($parent)->post(route('hijos.store'), [
            'nombres' => 'Ana Pérez',
            'doc_tipo' => 'DNI',
            'doc_numero' => $docNumero,
            'nums_emergencia' => ['3001234567'],
            'fecha_nacimiento' => '2012-05-10',
        ])->assertRedirect(route('hijos.index'));

        $this->assertDatabaseHas('hijos', [
            'user_id' => $parent->id,
            'nombres' => 'Ana Pérez',
            'doc_numero' => $docNumero,
        ]);
    }

    public function test_admin_can_toggle_ver_fichas(): void
    {
        $admin = $this->adminUser();
        $hijo = Hijo::factory()->create(['ver_fichas' => false]);

        $this->actingAs($admin)
            ->patch(route('hijos.update', $hijo), [
                'user_id' => $hijo->user_id,
                'nombres' => $hijo->nombres,
                'doc_numero' => (string) $hijo->doc_numero,
                'nums_emergencia' => $hijo->nums_emergencia,
                'ver_fichas' => true,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertTrue($hijo->fresh()->ver_fichas);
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

    public function test_non_admin_cannot_access_all_children_view(): void
    {
        $this->actingAs($this->parentUser())
            ->get(route('hijos.all'))
            ->assertForbidden();
    }
}
