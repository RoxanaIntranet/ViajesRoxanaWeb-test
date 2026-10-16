<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. El seguro va primero: Nunca ejecutar en producción
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException(
                'DatabaseSeeder no se ejecuta fuera de local/testing. En producción cree el admin con php artisan tinker.'
            );
        }

        // 2. Crear al Administrador oficial (Solo uno)
        User::firstOrCreate(
            ['email' => 'admin@viajesroxana.com'],
            [
                'name' => 'Administrador',
                'phone' => '51999999999',
                'dni' => '12345678',
                'is_admin' => true,
                'rol' => User::ROL_ADMIN,
                'email_verified_at' => now(),
                'password' => bcrypt('12345678'), // Siempre encriptado
            ]
        );

        // 3. Crear usuario Test
        User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Usuario Test',
                'phone' => '3007654321',
                'is_admin' => false,
                'password' => bcrypt('password'), // Encriptado para que puedas loguearte
            ]
        );

        // 4. Crear usuarios aleatorios y ejecutar los demás seeders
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