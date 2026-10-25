<?php

namespace Tests\Feature;

use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PaqueteStoreTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_paquete_with_image_in_public_img(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
        ]);

        Storage::fake('public');
        $file = UploadedFile::fake()->image('cusco.jpg');

        $this->actingAs($admin)
            ->post(route('paquetes.store'), [
                'nombre' => 'Cusco Magico',
                'destino' => 'Cusco',
                'descripcion' => 'Viaje escolar',
                'activo' => 1,
                'imagen' => $file,
            ])
            ->assertRedirect(route('paquetes.index'));

        $paquete = Paquete::query()->first();

        $this->assertNotNull($paquete);
        $this->assertNotNull($paquete->imagen);
        $this->assertStringStartsWith('paquetes/', $paquete->imagen);
        $this->assertSame('/media/'.$paquete->imagen, $paquete->imagen_url);
        Storage::disk('public')->assertExists($paquete->imagen);

        $this->get($paquete->imagen_url)->assertOk();
    }

    public function test_admin_can_create_paquete_without_image(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
            'rol' => User::ROL_ADMIN,
        ]);

        $this->actingAs($admin)
            ->post(route('paquetes.store'), [
                'nombre' => 'Arequipa',
                'destino' => 'Arequipa',
                'activo' => 1,
            ])
            ->assertRedirect(route('paquetes.index'));

        $this->assertDatabaseHas('paquetes', [
            'nombre' => 'Arequipa',
            'imagen' => null,
        ]);
    }

    public function test_imagen_url_uses_public_img_path(): void
    {
        $paquete = new Paquete([
            'imagen' => 'img/paquetes/antigua.webp',
        ]);

        $this->assertSame('/img/paquetes/antigua.webp', $paquete->imagen_url);
    }

    public function test_storage_style_path_still_resolves_under_public_img(): void
    {
        $paquete = new Paquete([
            'imagen' => 'paquetes/foto-guardada-en-storage.webp',
        ]);

        $this->assertSame('/media/paquetes/foto-guardada-en-storage.webp', $paquete->imagen_url);
    }
}
