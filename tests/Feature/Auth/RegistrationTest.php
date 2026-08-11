<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_screen_can_be_rendered(): void
    {
        $response = $this->get('/register');

        $response->assertStatus(200);
    }

    public function test_new_users_can_register(): void
    {
        $response = $this->post('/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone_country_code' => '51',
            'phone' => '987654321',
            'tipo_doc' => 1,
            'dni' => '12345678',
            'parentesco' => 1,
            'password' => 'Password1',
            'password_confirmation' => 'Password1',
            'privacy_policy_accepted' => true,
            'terms_accepted' => true,
        ]);

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', [
            'email' => 'test@example.com',
            'phone' => '51987654321',
        ]);
        $response->assertRedirect('/?registrar_hijo=1');
        $response->assertSessionHas('registration_toast', [
            'title' => '¡Cuenta creada con éxito!',
            'text' => 'Ya puedes iniciar sesión con tu correo y contraseña.',
        ]);
    }

    public function test_registration_toast_includes_marketing_when_accepted(): void
    {
        $response = $this->post('/register', [
            'name' => 'Test User',
            'email' => 'marketing@example.com',
            'phone_country_code' => '51',
            'phone' => '987111222',
            'tipo_doc' => 1,
            'dni' => '87654321',
            'parentesco' => 1,
            'password' => 'Password1',
            'password_confirmation' => 'Password1',
            'privacy_policy_accepted' => true,
            'terms_accepted' => true,
            'marketing_accepted' => true,
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect('/?registrar_hijo=1');
        $response->assertSessionHas('registration_toast', [
            'title' => '¡Cuenta creada con éxito!',
            'text' => 'Ya puedes iniciar sesión con tu correo y contraseña. También recibirás nuestras promociones y novedades.',
        ]);
    }

    public function test_users_can_register_with_alphanumeric_passport(): void
    {
        $response = $this->post('/register', [
            'name' => 'Test User',
            'email' => 'passport@example.com',
            'phone_country_code' => '51',
            'phone' => '912345678',
            'tipo_doc' => 3,
            'dni' => 'AB1234567',
            'parentesco' => 1,
            'password' => 'Password1',
            'password_confirmation' => 'Password1',
            'privacy_policy_accepted' => true,
            'terms_accepted' => true,
        ]);

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', [
            'email' => 'passport@example.com',
            'tipo_doc' => 3,
            'dni' => 'AB1234567',
        ]);
        $response->assertRedirect('/?registrar_hijo=1');
        $response->assertSessionHas('registration_toast.title', '¡Cuenta creada con éxito!');
    }
}
