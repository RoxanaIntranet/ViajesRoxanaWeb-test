<?php

namespace Tests\Feature;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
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

        if (! Schema::hasTable('equipajes')) {
            Schema::create('equipajes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->string('tip_maleta')->nullable();
                $table->unsignedTinyInteger('peso_kg')->nullable();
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

        if (Schema::hasTable('equipajes') && ! Schema::hasColumn('equipajes', 'peso_kg')) {
            Schema::table('equipajes', function (Blueprint $table) {
                $table->unsignedTinyInteger('peso_kg')->nullable();
            });
        }

        if (! Schema::hasTable('pulseras_nfc')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2026_07_08_000000_create_pulseras_nfc_table.php',
                '--force' => true,
            ]);
        }

        if (! Schema::hasColumn('pulseras_nfc', 'tipo')) {
            Artisan::call('migrate', [
                '--path' => 'database/migrations/2026_07_21_000000_add_tipo_and_equipaje_id_to_pulseras_nfc_table.php',
                '--force' => true,
            ]);
        }

        if (! Schema::hasColumn('pulseras_nfc', 'participante_id')) {
            Schema::table('pulseras_nfc', function (Blueprint $table) {
                $table->unsignedBigInteger('participante_id')->nullable();
            });
        }

        if (! Schema::hasTable('inscripciones')) {
            Schema::create('inscripciones', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('hijo_id');
                $table->unsignedBigInteger('grupo_id')->nullable();
                $table->unsignedBigInteger('subgrupo_id')->nullable();
                $table->unsignedBigInteger('paquete_id')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('grupos')) {
            Schema::create('grupos', function (Blueprint $table) {
                $table->id();
                $table->string('nombre');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('subgrupos')) {
            Schema::create('subgrupos', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('grupo_id');
                $table->string('nombre');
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

    public function test_bag_bracelet_redirects_from_student_url_to_maleta_url(): void
    {
        $hijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create(['hijo_id' => $hijo->id]);
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.show', ['token' => $pulsera->token]))
            ->assertRedirect(route('ficha-publica.maleta', ['token' => $pulsera->token]));
    }

    public function test_student_bracelet_redirects_from_maleta_url(): void
    {
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->asignada()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
        ]);

        $this->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertRedirect(route('ficha-publica.show', ['token' => $pulsera->token]));
    }

    public function test_bag_bracelet_renders_independent_public_card(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => ['988777666'],
        ]);

        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'num_etiqueta' => 'VR-101',
            'color' => 'Azul',
            'marca' => 'Samsonite',
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowEquipaje')
                ->where('disponible', true)
                ->where('ficha.equipaje.tipo_maleta', 'Maleta de bodega (23 kg)')
                ->where('ficha.equipaje.num_etiqueta', 'VR-101')
                ->where('ficha.participante.nombre_completo', 'Mateo Ruiz')
                ->where('ficha.ficha_pendiente', false)
            );
    }

    public function test_bag_bracelet_assigned_to_child_without_luggage_is_public(): void
    {
        $hijo = Hijo::factory()->create([
            'nombres' => 'Lucia Vega',
            'nums_emergencia' => ['911222333'],
        ]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('FichaPublicaNfc/ShowEquipaje')
                ->where('disponible', true)
                ->where('ficha.ficha_pendiente', true)
                ->where('ficha.hay_maletas_registradas', false)
                ->where('ficha.participante.nombre_completo', 'Lucia Vega')
            );
    }

    public function test_pending_bag_card_flags_luggage_the_parent_already_registered(): void
    {
        $hijo = Hijo::factory()->create(['nombres' => 'Lucia Vega']);
        Equipaje::factory()->for($hijo)->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);

        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ficha.ficha_pendiente', true)
                ->where('ficha.hay_maletas_registradas', true)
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
            'tip_maleta' => Equipaje::TIPO_BODEGA,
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

        $this->get(route('ficha-publica.maleta.pdf', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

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
        $equipaje = Equipaje::factory()->create(['tip_maleta' => Equipaje::TIPO_BODEGA]);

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

    public function test_can_assign_bag_bracelet_to_child_and_existing_bag(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
        ]);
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
            ->assertSessionHasNoErrors();

        $pulsera->refresh();
        $this->assertSame(PulseraNfc::TIPO_MALETA, $pulsera->tipo);
        $this->assertSame($hijo->id, $pulsera->hijo_id);
        $this->assertSame($equipaje->id, $pulsera->equipaje_id);
        $this->assertSame(PulseraNfc::ESTADO_ASIGNADA, $pulsera->estado);
    }

    public function test_cannot_assign_carry_on_luggage_to_bag_bracelet(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $hijo->id,
            'tip_maleta' => Equipaje::TIPO_CABINA,
        ]);
        $pulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulsera), [
                'nombre' => $pulsera->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijo->id,
                'equipaje_id' => $equipaje->id,
            ])
            ->assertSessionHasErrors('equipaje_id');

        $this->assertNull($pulsera->fresh()->equipaje_id);
    }

    public function test_can_assign_bag_bracelet_to_child_without_luggage(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulsera->id), [
                'nombre' => $pulsera->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $pulsera->refresh();
        $this->assertSame(PulseraNfc::TIPO_MALETA, $pulsera->tipo);
        $this->assertSame($hijo->id, $pulsera->hijo_id);
        $this->assertNull($pulsera->equipaje_id);
        $this->assertSame(PulseraNfc::ESTADO_ASIGNADA, $pulsera->estado);
        $this->assertSame(
            route('ficha-publica.maleta', ['token' => $pulsera->token]),
            $pulsera->url_publica
        );
    }

    public function test_child_cannot_have_more_than_one_bag_bracelet(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $pulseraAlumno = PulseraNfc::factory()->create();
        $primeraMaleta = PulseraNfc::factory()->create();
        $segundaMaleta = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulseraAlumno), [
                'nombre' => $pulseraAlumno->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertSessionHasNoErrors();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $primeraMaleta), [
                'nombre' => $primeraMaleta->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertSessionHasNoErrors();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $segundaMaleta), [
                'nombre' => $segundaMaleta->nombre,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertSessionHasErrors('pulsera_maleta_id');

        $this->assertSame(1, PulseraNfc::query()->where('hijo_id', $hijo->id)->where('tipo', PulseraNfc::TIPO_ALUMNO)->count());
        $this->assertSame(1, PulseraNfc::query()->where('hijo_id', $hijo->id)->where('tipo', PulseraNfc::TIPO_MALETA)->count());
    }

    public function test_rejects_bag_from_another_child(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $otroHijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create([
            'hijo_id' => $otroHijo->id,
            'tip_maleta' => Equipaje::TIPO_BODEGA,
        ]);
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
            ->assertSessionHasErrors('equipaje_id');
    }

    public function test_admin_can_update_and_delete_bracelet(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->create();

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulsera), [
                'nombre' => 'Sin correa',
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $pulsera->refresh();
        $this->assertSame('Sin correa', $pulsera->nombre);
        $this->assertSame($hijo->id, $pulsera->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_ASIGNADA, $pulsera->estado);

        $this->actingAs($admin)
            ->delete(route('Fichas-nfc.destroy', $pulsera))
            ->assertRedirect(route('Fichas-nfc.index'));

        $this->assertDatabaseMissing('pulseras_nfc', ['id' => $pulsera->id]);
    }

    public function test_can_mark_assigned_bracelet_as_lost(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->create([
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulsera), [
                'nombre' => $pulsera->nombre,
                'estado' => PulseraNfc::ESTADO_PERDIDA,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => $hijo->id,
                'equipaje_id' => '',
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $pulsera->refresh();
        $this->assertSame(PulseraNfc::ESTADO_PERDIDA, $pulsera->estado);
        $this->assertSame($hijo->id, $pulsera->hijo_id);
    }

    public function test_unassigning_bracelet_returns_it_to_available(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $pulsera = PulseraNfc::factory()->create([
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->put(route('Fichas-nfc.update', $pulsera), [
                'nombre' => $pulsera->nombre,
                'estado' => PulseraNfc::ESTADO_ASIGNADA,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => '',
                'equipaje_id' => '',
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $pulsera->refresh();
        $this->assertNull($pulsera->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_DISPONIBLE, $pulsera->estado);
    }

    public function test_admin_can_create_several_bracelets_in_one_request(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $before = PulseraNfc::query()->count();
        $conHuecoAntes = PulseraNfc::query()->where('nombre', 'Con hueco')->count();

        $this->actingAs($admin)
            ->post(route('Fichas-nfc.store'), [
                'nombre' => 'Con hueco',
                'cantidad' => 3,
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $this->assertSame($before + 3, PulseraNfc::query()->count());
        $this->assertSame(
            $conHuecoAntes + 3,
            PulseraNfc::query()->where('nombre', 'Con hueco')->where('estado', PulseraNfc::ESTADO_DISPONIBLE)->count()
        );
    }

    public function test_admin_can_create_tarjeta_physical_type(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->post(route('Fichas-nfc.store'), [
                'nombre' => 'Tarjeta',
                'cantidad' => 1,
            ])
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('pulseras_nfc', [
            'nombre' => 'Tarjeta',
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }

    public function test_index_can_filter_by_estado(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $perdida = PulseraNfc::factory()->create(['estado' => PulseraNfc::ESTADO_PERDIDA]);
        PulseraNfc::factory()->create(['estado' => PulseraNfc::ESTADO_DISPONIBLE]);

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', ['estado' => PulseraNfc::ESTADO_PERDIDA]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PulseraNfc/Index')
                ->where('filters.estado', (string) PulseraNfc::ESTADO_PERDIDA)
                ->where('pulseras.data.0.id', $perdida->id)
                ->where('pulseras.data.0.estado', PulseraNfc::ESTADO_PERDIDA)
            );
    }

    public function test_bulk_writer_includes_student_and_luggage_nfc(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create(['doc_numero' => '74859621']);
        $pulseraAlumno = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $pulseraMaleta = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->get(route('Fichas-nfc.index', ['search' => $hijo->doc_numero]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('writerQueue', 2)
                ->where('writerQueue', function ($queue) use ($pulseraAlumno, $pulseraMaleta) {
                    $rows = collect($queue)->keyBy('id');

                    return $rows[$pulseraAlumno->id]['tipo'] === PulseraNfc::TIPO_ALUMNO
                        && $rows[$pulseraAlumno->id]['url_publica'] === $pulseraAlumno->url_publica
                        && $rows[$pulseraMaleta->id]['tipo'] === PulseraNfc::TIPO_MALETA
                        && $rows[$pulseraMaleta->id]['url_publica'] === $pulseraMaleta->url_publica;
                })
            );
    }

    public function test_index_pagination_does_not_repeat_rows_with_the_same_created_at(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $createdAt = now();
        $pulseras = PulseraNfc::factory()->count(15)->create([
            'estado' => PulseraNfc::ESTADO_DANADA,
        ]);

        PulseraNfc::query()
            ->whereIn('id', $pulseras->pluck('id'))
            ->update([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

        $ids = collect();

        foreach ([1, 2] as $pageNumber) {
            $this->actingAs($admin)
                ->get(route('Fichas-nfc.index', [
                    'estado' => PulseraNfc::ESTADO_DANADA,
                    'page' => $pageNumber,
                ]))
                ->assertOk()
                ->assertInertia(function ($page) use ($ids) {
                    $rows = $page->toArray()['props']['pulseras']['data'] ?? [];

                    foreach ($rows as $row) {
                        $ids->push($row['id']);
                    }

                    return $page->component('PulseraNfc/Index');
                });
        }

        $this->assertNotEmpty($ids);
        $this->assertSame($ids->count(), $ids->unique()->count());
    }

    public function test_admin_can_release_all_assigned_bracelets_without_touching_other_states(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $hijo = Hijo::factory()->create();
        $equipaje = Equipaje::factory()->create();

        $asignadaAlumno = PulseraNfc::factory()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $asignadaMaleta = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'equipaje_id' => $equipaje->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
        $disponible = PulseraNfc::factory()->create([
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
        $perdida = PulseraNfc::factory()->create([
            'hijo_id' => $hijo->id,
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_PERDIDA,
        ]);

        $this->actingAs($admin)
            ->post(route('Fichas-nfc.liberar-asignadas'))
            ->assertRedirect(route('Fichas-nfc.index'))
            ->assertSessionHas('success');

        $asignadaAlumno->refresh();
        $asignadaMaleta->refresh();
        $disponible->refresh();
        $perdida->refresh();

        $this->assertNull($asignadaAlumno->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_DISPONIBLE, $asignadaAlumno->estado);
        $this->assertNull($asignadaMaleta->equipaje_id);
        $this->assertSame(PulseraNfc::ESTADO_DISPONIBLE, $asignadaMaleta->estado);
        $this->assertSame(PulseraNfc::ESTADO_DISPONIBLE, $disponible->estado);
        $this->assertSame($hijo->id, $perdida->hijo_id);
        $this->assertSame(PulseraNfc::ESTADO_PERDIDA, $perdida->estado);
    }

    public function test_parent_cannot_release_assigned_bracelets(): void
    {
        $parent = User::factory()->create(['is_admin' => false, 'rol' => 1]);
        PulseraNfc::factory()->create([
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($parent)
            ->post(route('Fichas-nfc.liberar-asignadas'))
            ->assertForbidden();
    }

    public function test_guest_bag_card_does_not_expose_guardian_whatsapp(): void
    {
        $padre = User::factory()->create([
            'name' => 'Rosa Quispe',
            'phone' => '51'.random_int(900000000, 999999999),
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create(['nombres' => 'Mateo Ruiz']);
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('puede_enviar_whatsapp', false)
                ->where('ficha.whatsapp', null)
                ->where('ficha.itinerario', null)
            );
    }

    public function test_staff_bag_card_includes_itinerary_and_guardian_destinations(): void
    {
        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $telefonoPadre = '51'.random_int(900000000, 999999999);
        $padre = User::factory()->create([
            'name' => 'Rosa Quispe',
            'phone' => $telefonoPadre,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => ['988777666'],
        ]);
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->get(route('ficha-publica.maleta', ['token' => $pulsera->token]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('puede_enviar_whatsapp', true)
                ->where('ficha.whatsapp.padre.nombre', 'Rosa Quispe')
                ->where('ficha.whatsapp.padre.telefono_display', $telefonoPadre)
                ->where('ficha.whatsapp.emergencia.telefono_display', '988777666')
                ->where('ficha.itinerario.es_un_solo_dia', true)
            );
    }

    public function test_staff_can_queue_whatsapp_from_bag_bracelet(): void
    {
        Bus::fake();

        $admin = User::factory()->create(['is_admin' => true, 'estado' => true]);
        $telefonoPadre = '51'.random_int(900000000, 999999999);
        $padre = User::factory()->create([
            'rol' => User::ROL_PADRE,
            'name' => 'Rosa Quispe',
            'phone' => $telefonoPadre,
            'estado' => true,
        ]);
        $hijo = Hijo::factory()->for($padre, 'user')->create([
            'nombres' => 'Mateo Ruiz',
            'nums_emergencia' => [],
        ]);
        $pulsera = PulseraNfc::factory()->create([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijo->id,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);

        $this->actingAs($admin)
            ->postJson(route('ficha-publica.whatsapp', $pulsera->token), [
                'mensaje' => 'La maleta ya está en el bus',
                'url_mapa' => 'https://maps.app.goo.gl/test',
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Se ha enviado WhatsApp a 1 destinatario(s).');

        Bus::assertDispatched(SendTrazabilidadWhatsAppJob::class, function (SendTrazabilidadWhatsAppJob $job) use ($hijo, $padre, $telefonoPadre) {
            return $job->hijoId === $hijo->id
                && $job->userId === $padre->id
                && $job->telefono === $telefonoPadre
                && $job->mensajeCorto === 'La maleta ya está en el bus'
                && $job->contexto === 'ficha-publica-nfc'
                && str_contains($job->mensajeWhatsApp, 'Mateo Ruiz');
        });
    }
}
