<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class FichaPublicaEquipajeNfcTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->ensureSchema();
    }

    private function ensureSchema(): void
    {
        $paths = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/2025_08_20_222336_create_hijos_table.php',
            'database/migrations/2025_09_15_120000_add_password_hijo_to_hijos_table.php',
            'database/migrations/2025_10_04_003239_add_ver_fichas_to_hijos_table.php',
            'database/migrations/2026_08_18_000000_create_contactos_emergencia_table.php',
        ];

        foreach ($paths as $path) {
            Artisan::call('migrate', ['--path' => $path, '--force' => true]);
        }

        if (!Schema::hasTable('equipajes')) {
            Schema::create('equipajes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->string('tip_maleta')->nullable();
                $table->string('num_etiqueta', 100)->nullable();
                $table->string('color', 50)->nullable();
                $table->text('caracteristicas')->nullable();
                $table->string('marca', 100)->nullable();
                $table->decimal('peso', 8, 2)->nullable();
                $table->text('images')->nullable();
                $table->text('images1')->nullable();
                $table->text('images2')->nullable();
                $table->string('lugar_regis', 255)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pulseras_nfc')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
                '--force' => true,
            ]);
        }

        if (!Schema::hasColumn('pulseras_nfc', 'tipo')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2026_07_21_000000_add_tipo_and_equipaje_id_to_pulseras_nfc_table.php',
                '--force' => true,
            ]);
        }

        if (!Schema::hasTable('inscripciones')) {
            Schema::create('inscripciones', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->unsignedBigInteger('grupo_id')->nullable();
                $table->unsignedBigInteger('subgrupo_id')->nullable();
                $table->unsignedBigInteger('paquete_id')->nullable();
                $table->timestamps();
            });
        }
    }

    public function test_child_bracelet_still_renders_student_public_card(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Ana Maria Lopez',
            'nums_emergencia' => ['999888777'],
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowAlumno')
                ->where('disponible', true)
                ->where('ficha.nombre_completo', 'Ana Maria Lopez')
            );
    }

    public function test_bag_bracelet_renders_independent_public_card(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => ['988777666'],
        ]);

        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => 'Maleta de 23 kg',
            'num_etiqueta' => 'VR-101',
            'color' => 'Azul',
            'marca' => 'Samsonite',
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => null,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowEquipaje')
                ->where('disponible', true)
                ->where('ficha.equipaje.tipo_maleta', 'Maleta de 23 kg')
                ->where('ficha.equipaje.num_etiqueta', 'VR-101')
                ->where('ficha.participante.nombre_completo', 'Mateo Ruiz')
            );
    }

    public function test_bag_bracelet_pdf_returns_pdf(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => ['988777666'],
        ]);

        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => 'Maleta de 23 kg',
            'num_etiqueta' => 'VR-101',
            'color' => 'Azul',
            'marca' => 'Samsonite',
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => null,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.pdf', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_unavailable_bag_bracelet_pdf_returns_404(): void
    {
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);

        $this->get(route('ficha-publica.pdf', ['token' => $pulsera->token]))
            ->assertNotFound();
    }

    public function test_cannot_assign_same_bag_to_two_bracelets(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $equipaje = Equipaje::factory()->create();

        $primeraPulsera = PulseraNfc::factory()->create();
        $segundaPulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $primeraPulsera->id), [
                'nombre' => $primeraPulsera->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => '',
                'equipaje_id' => $equipaje->id,
            ])
            ->assertRedirect(route('Fichas-nfc.index'));

        $primeraPulsera->refresh();
        $this->assertSame(PulseraNfc::TIPO_MALETA, $primeraPulsera->tipo);
        $this->assertSame($equipaje->id, $primeraPulsera->equipaje_id);
        $this->assertSame(PulseraNfc::ESTADO_ASIGNADA, $primeraPulsera->estado);

        $this->actingAs($admin)
            ->from(route('Fichas-nfc.index'))
            ->put(route('Fichas-nfc.update', $segundaPulsera->id), [
                'nombre' => $segundaPulsera->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => '',
                'equipaje_id' => $equipaje->id,
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasErrors('equipaje_id');
    }

    public function test_rejects_submitting_child_and_bag_at_the_same_time(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create(['hijo_id' => $hijo->id]);
        $pulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->from(route('Fichas-nfc.index'))
            ->put(route('Fichas-nfc.update', $pulsera->id), [
                'nombre' => $pulsera->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijo->id,
                'equipaje_id' => $equipaje->id,
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasErrors(['hijo_id', 'equipaje_id']);
    }
}
