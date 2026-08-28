<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Demo local: nunca en producción. El admin real se crea a mano (Tinker), no por seeder.
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException(
                'DatabaseSeeder no se ejecuta fuera de local/testing. En producción cree el admin con php artisan tinker.'
            );
        }

        User::firstOrCreate(
            ['email' => 'admin@viajesroxana.com'],
            [
                'name' => 'Administrador',
                'phone' => '3001234567',
                'is_admin' => true,
                'rol' => User::ROL_ADMIN,
                'email_verified_at' => now(),
                'password' => 'password',
            ]
        );

        User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Usuario Test',
                'phone' => '3007654321',
                'is_admin' => false,
                'password' => 'password',
            ]
        );

        User::factory(8)->create();

        $this->call([
            PaqueteSeeder::class,
            GrupoSeeder::class,
            HijoSeeder::class,
            SaludFichaSeeder::class,
            NutricionFichaSeeder::class,
            InscripcionSeeder::class,
            GeolocalizacionSeeder::class,
            RecorridoPaqueteSeeder::class,
            TrazabilidadSeeder::class,
            NotificacionSeeder::class,
        ]);
    }
}
