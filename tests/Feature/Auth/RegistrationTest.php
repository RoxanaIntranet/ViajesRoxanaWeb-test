<?php

namespace Tests\Feature\Auth;

use App\Models\Grupo;
use App\Models\Paquete;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    private Grupo $group;

    protected function setUp(): void
    {
        parent::setUp();

        $package = Paquete::query()->create([
            'nombre' => 'Viaje escolar',
            'destino' => 'Cusco',
            'activo' => true,
        ]);

        $this->group = Grupo::query()->create([
            'paquete_id' => $package->id,
            'nombre' => 'Colegio ejemplo',
            'codigo' => 'colegio-ejemplo-2026',
            'fecha_inicio' => '2026-10-01',
            'fecha_fin' => '2026-10-05',
            'activo' => true,
        ]);
    }

    public function test_registration_screen_shows_group_code_form_without_verification(): void
    {
        $response = $this->get('/register');

        $response->assertInertia(fn (Assert $page) => $page
            ->component('Auth/Register')
            ->where('groupCodeVerified', false));
    }

    public function test_valid_group_code_enables_registration(): void
    {
        $response = $this->post(route('register.verify-group'), [
            'codigo' => $this->group->codigo,
        ]);

        $response->assertRedirect(route('register'));
        $response->assertSessionHas('registration_group_id', $this->group->id);

        $this->get('/register')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Register')
                ->where('groupCodeVerified', true));
    }

    public function test_invalid_group_code_is_rejected(): void
    {
        $response = $this->post(route('register.verify-group'), [
            'codigo' => 'codigo-inexistente',
        ]);

        $response->assertSessionHasErrors('codigo');
        $response->assertSessionMissing('registration_group_id');
    }

    public function test_registration_requires_a_verified_group_code(): void
    {
        $response = $this->post('/register', $this->registrationData());

        $response->assertSessionHasErrors('codigo');
        $this->assertGuest();
        $this->assertDatabaseMissing('users', [
            'email' => 'test@example.com',
        ]);
    }

    public function test_new_users_can_register(): void
    {
        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post('/register', $this->registrationData());

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', [
            'email' => 'test@example.com',
            'phone' => '51987654321',
            'fecha_nacimiento' => '1990-05-15',
        ]);
        $response->assertRedirect('/?registrar_hijo=1');
        $response->assertSessionHas('registration_toast', [
            'title' => '¡Cuenta creada con éxito!',
            'text' => 'Ya puedes iniciar sesión con tu correo y contraseña.',
        ]);
        $response->assertSessionMissing('registration_group_id');
    }

    public function test_registration_toast_includes_marketing_when_accepted(): void
    {
        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post('/register', [
            ...$this->registrationData(),
            'email' => 'marketing@example.com',
            'phone' => '987111222',
            'dni' => '87654321',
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
        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post('/register', [
            ...$this->registrationData(),
            'email' => 'passport@example.com',
            'phone' => '912345678',
            'tipo_doc' => 3,
            'dni' => 'AB1234567',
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

    public function test_step_one_check_requires_a_verified_group_code(): void
    {
        $response = $this->post(route('register.check-step-1'), $this->registrationData());

        $response->assertSessionHasErrors('codigo');
        $this->assertGuest();
        $this->assertDatabaseMissing('users', [
            'email' => 'test@example.com',
        ]);
    }

    public function test_step_one_check_accepts_available_personal_data(): void
    {
        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post(route('register.check-step-1'), $this->registrationData());

        $response->assertRedirect(route('register'));
        $response->assertSessionHasNoErrors();
        $this->assertGuest();
        $this->assertDatabaseMissing('users', [
            'email' => 'test@example.com',
        ]);
    }

    public function test_step_one_check_rejects_duplicate_email(): void
    {
        User::factory()->create([
            'email' => 'test@example.com',
            'phone' => '51911111111',
            'dni' => '87654321',
        ]);

        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post(route('register.check-step-1'), $this->registrationData());

        $response->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_step_one_check_rejects_duplicate_dni(): void
    {
        User::factory()->create([
            'email' => 'otro@example.com',
            'phone' => '51911111111',
            'dni' => '12345678',
        ]);

        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post(route('register.check-step-1'), $this->registrationData());

        $response->assertSessionHasErrors('dni');
        $this->assertGuest();
    }

    public function test_step_one_check_rejects_duplicate_phone(): void
    {
        User::factory()->create([
            'email' => 'otro@example.com',
            'phone' => '51987654321',
            'dni' => '87654321',
        ]);

        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post(route('register.check-step-1'), $this->registrationData());

        $response->assertSessionHasErrors('phone');
        $this->assertGuest();
    }

    public function test_registration_requires_fecha_nacimiento(): void
    {
        $payload = $this->registrationData();
        unset($payload['fecha_nacimiento']);

        $response = $this->withSession([
            'registration_group_id' => $this->group->id,
        ])->post('/register', $payload);

        $response->assertSessionHasErrors('fecha_nacimiento');
        $this->assertGuest();
        $this->assertDatabaseMissing('users', [
            'email' => 'test@example.com',
        ]);
    }

    private function registrationData(): array
    {
        return [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone_country_code' => '51',
            'phone' => '987654321',
            'tipo_doc' => 1,
            'dni' => '12345678',
            'parentesco' => 1,
            'fecha_nacimiento' => '1990-05-15',
            'password' => 'Password1',
            'password_confirmation' => 'Password1',
            'privacy_policy_accepted' => true,
            'terms_accepted' => true,
        ];
    }
}
