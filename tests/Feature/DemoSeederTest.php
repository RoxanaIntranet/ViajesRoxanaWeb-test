<?php

namespace Tests\Feature;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Paquete;
use App\Models\Participante;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seed_creates_one_admin_roles_schools_and_students(): void
    {
        $this->seed(DatabaseSeeder::class);

        $admin = User::where('email', 'admin@demo.test')->sole();
        $this->assertTrue($admin->is_admin);
        $this->assertSame(User::ROL_ADMIN, (int) $admin->rol);
        $this->assertSame(1, User::where('is_admin', true)->count());
        $this->assertTrue(Hash::check(DatabaseSeeder::PASSWORD, $admin->password));
        $this->assertSame(
            [User::ROL_PADRE, User::ROL_TC, User::ROL_DOCTOR, User::ROL_ENCARGADO],
            User::where('is_admin', false)->orderBy('rol')->pluck('rol')->map(fn ($rol) => (int) $rol)->all(),
        );

        $this->assertSame(2, Paquete::count());
        $sanMartin = Grupo::where('codigo', 'COLEGIO-SAN-MARTIN')->sole();
        $santaRosa = Grupo::where('codigo', 'COLEGIO-SANTA-ROSA')->sole();
        $this->assertSame('Colegio San Martín', $sanMartin->nombre);
        $this->assertTrue($sanMartin->ver_fichas);
        $this->assertSame('doctor@demo.test', $sanMartin->doctor->email);
        $this->assertTrue($santaRosa->permiteVinculacionSinFechaNacimiento());
        $this->assertFalse($santaRosa->ver_fichas);

        $bus = $sanMartin->subgrupos()->where('nombre', 'Bus 1')->sole();
        $this->assertTrue($bus->viajeEnCursoHoy());
        $this->assertSame('tc@demo.test', $bus->tc->email);
        $this->assertSame('encargado@demo.test', $bus->encargado->email);

        $hijo = Hijo::where('doc_numero', '70000001')->sole();
        $this->assertSame('padre@demo.test', $hijo->user->email);
        $this->assertSame($bus->id, $hijo->inscripciones()->sole()->subgrupo_id);
        $this->assertSame(2, $hijo->user->hijos()->count());
        $this->assertSame(Participante::ESTADO_PENDIENTE, Participante::where('doc_numero', '70000003')->sole()->estado);
        $this->assertNull($santaRosa->participantes()->where('doc_numero', '70000004')->sole()->fecha_nacimiento);

        $this->assertDatabaseCount('users', 5);
        $this->assertDatabaseCount('inscripciones', 2);
        $this->assertDatabaseCount('participantes', 4);
    }

    public function test_running_seed_again_does_not_duplicate_or_overwrite_edits(): void
    {
        $this->seed(DatabaseSeeder::class);

        $padre = User::where('email', 'padre@demo.test')->sole();
        $padre->update(['name' => 'Ana Quispe editada']);
        $inicio = Grupo::where('codigo', 'COLEGIO-SAN-MARTIN')->sole()->fecha_inicio->toDateString();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame('Ana Quispe editada', $padre->fresh()->name);
        $this->assertSame($inicio, Grupo::where('codigo', 'COLEGIO-SAN-MARTIN')->sole()->fecha_inicio->toDateString());
        $this->assertDatabaseCount('users', 5);
        $this->assertDatabaseCount('paquetes', 2);
        $this->assertDatabaseCount('grupos', 2);
        $this->assertDatabaseCount('hijos', 2);
        $this->assertDatabaseCount('participantes', 4);
    }
}
