<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WhatsAppFloatButtonTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_login_shares_whatsapp_contact_phone(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Login')
                ->where('whatsapp_contact_phone', '51999999999'));
    }

    public function test_authenticated_home_shares_whatsapp_contact_phone(): void
    {
        $user = User::factory()->create(['rol' => 1]);

        $this->actingAs($user)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Welcome')
                ->where('whatsapp_contact_phone', '51999999999'));
    }

    public function test_phone_is_sanitized_to_digits(): void
    {
        config(['services.whatsapp.contact_phone' => '+51 987 654 321']);

        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('whatsapp_contact_phone', '51987654321'));
    }

    public function test_empty_phone_hides_the_shared_number(): void
    {
        config(['services.whatsapp.contact_phone' => '']);

        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('whatsapp_contact_phone', null));
    }
}
