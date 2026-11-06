<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered(): void
    {
        $response = $this->get('/login');

        $response->assertStatus(200);
    }

    public function test_users_can_authenticate_using_the_login_screen(): void
    {
        $user = User::factory()->create([
            'is_admin' => true,
            'rol' => 2,
        ]);

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_tc_user_is_not_redirected_to_admin_dashboard_after_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 3,
        ]);

        $response = $this->withSession(['url.intended' => url('/dashboard')])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'password',
            ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard-tc', absolute: false));
    }

    public function test_doctor_user_is_not_redirected_to_admin_dashboard_after_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 4,
        ]);

        $response = $this->withSession(['url.intended' => url('/dashboard')])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'password',
            ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard-doctor', absolute: false));
    }

    public function test_users_can_not_authenticate_with_invalid_password(): void
    {
        $user = User::factory()->create();

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'email' => trans('auth.failed'),
        ]);
    }

    public function test_unknown_email_is_told_the_account_does_not_exist(): void
    {
        $response = $this->post('/login', [
            'email' => 'nadie@example.com',
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'email' => trans('auth.not_found'),
        ]);
    }

    public function test_inactive_users_can_not_authenticate(): void
    {
        $user = User::factory()->create([
            'estado' => false,
        ]);

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'email' => trans('auth.failed'),
        ]);
    }

    public function test_users_can_logout(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/logout');

        $this->assertGuest();
        $response->assertRedirect(route('login', absolute: false));
    }

    public function test_authenticated_user_can_switch_account_from_login(): void
    {
        $current = User::factory()->create([
            'email' => 'padre@example.com',
            'is_admin' => false,
            'rol' => 1,
        ]);
        $other = User::factory()->create([
            'email' => 'admin@example.com',
            'is_admin' => true,
            'rol' => 2,
        ]);

        $response = $this->actingAs($current)->post('/login', [
            'email' => $other->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($other);
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_failed_login_while_authenticated_keeps_current_user(): void
    {
        $current = User::factory()->create([
            'email' => 'padre@example.com',
        ]);

        $this->actingAs($current)->post('/login', [
            'email' => 'otro@example.com',
            'password' => 'wrong-password',
        ]);

        $this->assertAuthenticatedAs($current);
    }

    public function test_authenticated_admin_is_redirected_away_from_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => true,
            'rol' => 2,
        ]);

        $this->actingAs($user)
            ->get('/login')
            ->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_authenticated_parent_is_redirected_away_from_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 1,
        ]);

        $this->actingAs($user)
            ->get('/login')
            ->assertRedirect('/');
    }

    public function test_authenticated_tc_is_redirected_away_from_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 3,
        ]);

        $this->actingAs($user)
            ->get('/login')
            ->assertRedirect(route('dashboard-tc', absolute: false));
    }

    public function test_authenticated_doctor_is_redirected_away_from_login(): void
    {
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 4,
        ]);

        $this->actingAs($user)
            ->get('/login')
            ->assertRedirect(route('dashboard-doctor', absolute: false));
    }

    public function test_authenticated_user_is_redirected_away_from_password_recovery(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get('/forgot-password')
            ->assertRedirect('/');
    }

    public function test_guests_are_redirected_to_login_from_private_pages(): void
    {
        $this->get('/mis-viajes')->assertRedirect(route('login', absolute: false));
        $this->get('/profile')->assertRedirect(route('login', absolute: false));
    }

    public function test_logout_prevents_access_to_private_pages(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/logout')->assertRedirect(route('login', absolute: false));
        $this->assertGuest();

        $this->get('/mis-viajes')->assertRedirect(route('login', absolute: false));
    }

    public function test_private_pages_send_no_store_cache_headers(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/mis-viajes');

        $cacheControl = (string) $response->headers->get('Cache-Control');
        $this->assertStringContainsString('no-store', $cacheControl);
        $response->assertHeader('Pragma', 'no-cache');
    }

    public function test_login_page_sends_no_store_cache_headers(): void
    {
        $response = $this->get('/login');

        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }
}
