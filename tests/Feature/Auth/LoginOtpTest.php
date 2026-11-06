<?php

namespace Tests\Feature\Auth;

use App\Mail\LoginOtpMail;
use App\Models\LoginOtp;
use App\Models\User;
use App\Services\LoginOtpService;
use App\Services\WhatsAppService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class LoginOtpTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        $this->travelBack();

        parent::tearDown();
    }

    public function test_active_user_can_obtain_masked_login_channels(): void
    {
        $user = User::factory()->create([
            'email' => 'administracion@viajesroxana.com',
            'phone' => '987654321',
        ]);

        $response = $this->postJson(route('login.otp.channels'), [
            'email' => $user->email,
        ]);

        $response
            ->assertOk()
            ->assertJson([
                'email' => 'ad************@viajesroxana.com',
                'whatsapp' => '+51 *** *** 321',
            ]);
        $this->assertSame($user->id, session('login_otp_user_id'));
    }

    public function test_unknown_email_is_told_the_account_does_not_exist(): void
    {
        $inactive = User::factory()->create(['estado' => false]);

        $unknownResponse = $this->postJson(route('login.otp.channels'), [
            'email' => 'missing@example.com',
        ]);
        $inactiveResponse = $this->postJson(route('login.otp.channels'), [
            'email' => $inactive->email,
        ]);

        $unknownResponse
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', trans('auth.not_found'));
        $inactiveResponse
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'No pudimos continuar con los datos ingresados.');
    }

    public function test_code_can_be_sent_by_email_and_is_stored_as_a_hash(): void
    {
        Mail::fake();
        $user = User::factory()->create();

        $this->stageUser($user);

        $response = $this->postJson(route('login.otp.send'), [
            'channel' => 'email',
        ]);

        $response
            ->assertOk()
            ->assertJson([
                'channel' => 'email',
                'resend_after' => LoginOtpService::RESEND_AFTER_SECONDS,
            ]);

        $otp = LoginOtp::query()->whereBelongsTo($user)->firstOrFail();

        Mail::assertSent(LoginOtpMail::class, function (LoginOtpMail $mail) use ($otp, $user) {
            return $mail->hasTo($user->email)
                && Hash::check($mail->code, $otp->code_hash)
                && $mail->expiresInMinutes === LoginOtpService::EXPIRES_IN_MINUTES;
        });
        $this->assertNotSame(6, strlen($otp->code_hash));
    }

    public function test_code_can_be_sent_by_whatsapp(): void
    {
        $user = User::factory()->create(['phone' => '987654321']);
        $whatsApp = $this->mock(WhatsAppService::class);
        $whatsApp->shouldReceive('enviarCodigoAcceso')
            ->once()
            ->with($user->phone, \Mockery::pattern('/^\d{6}$/'), 5)
            ->andReturnTrue();

        $this->stageUser($user);

        $this->postJson(route('login.otp.send'), [
            'channel' => 'whatsapp',
        ])->assertOk()->assertJson(['channel' => 'whatsapp']);

        $this->assertDatabaseHas('login_otps', [
            'user_id' => $user->id,
            'channel' => 'whatsapp',
        ]);
    }

    public function test_failed_provider_invalidates_the_generated_code(): void
    {
        $user = User::factory()->create(['phone' => '987654321']);
        $whatsApp = $this->mock(WhatsAppService::class);
        $whatsApp->shouldReceive('enviarCodigoAcceso')->once()->andReturnFalse();

        $this->stageUser($user);

        $this->postJson(route('login.otp.send'), [
            'channel' => 'whatsapp',
        ])->assertStatus(503);

        $this->assertDatabaseMissing('login_otps', ['user_id' => $user->id]);
    }

    public function test_user_must_wait_before_requesting_another_code(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $this->stageUser($user);

        $this->postJson(route('login.otp.send'), ['channel' => 'email'])->assertOk();

        $this->postJson(route('login.otp.send'), ['channel' => 'email'])
            ->assertTooManyRequests()
            ->assertJsonStructure(['message', 'retry_after']);
    }

    public function test_resending_replaces_the_previous_code(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $this->stageUser($user);

        $this->postJson(route('login.otp.send'), ['channel' => 'email'])->assertOk();
        LoginOtp::query()->whereBelongsTo($user)->update([
            'code_hash' => Hash::make('111111'),
        ]);

        $this->travel(61)->seconds();
        $this->postJson(route('login.otp.send'), ['channel' => 'email'])->assertOk();

        $this->postJson(route('login.otp.verify'), ['code' => '111111'])
            ->assertUnprocessable()
            ->assertJson([
                'status' => 'incorrect',
                'attempts_remaining' => 4,
            ]);
    }

    public function test_expired_code_cannot_authenticate(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->sendEmailCode($user);

        $this->travel(6)->minutes();

        $this->postJson(route('login.otp.verify'), ['code' => $code])
            ->assertStatus(410)
            ->assertJson(['status' => 'expired']);

        $this->assertGuest();
        $this->assertDatabaseMissing('login_otps', ['user_id' => $user->id]);
    }

    public function test_code_is_invalidated_after_five_incorrect_attempts(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->sendEmailCode($user);
        $wrongCode = $code === '000000' ? '111111' : '000000';

        for ($attempt = 1; $attempt <= 4; $attempt++) {
            $response = $this->postJson(route('login.otp.verify'), ['code' => $wrongCode]);

            $response
                ->assertUnprocessable()
                ->assertJson([
                    'status' => 'incorrect',
                    'attempts_remaining' => 5 - $attempt,
                ]);
        }

        $this->postJson(route('login.otp.verify'), ['code' => $wrongCode])
            ->assertUnprocessable()
            ->assertJson([
                'status' => 'exhausted',
                'attempts_remaining' => 0,
            ]);

        $this->assertDatabaseMissing('login_otps', ['user_id' => $user->id]);
    }

    public function test_valid_code_authenticates_once_and_redirects_by_role(): void
    {
        Mail::fake();
        $user = User::factory()->create([
            'is_admin' => false,
            'rol' => 3,
        ]);
        $code = $this->sendEmailCode($user);

        $this->postJson(route('login.otp.verify'), ['code' => $code])
            ->assertOk()
            ->assertJson([
                'status' => 'verified',
                'redirect' => route('dashboard-tc', absolute: false),
            ]);

        $this->assertAuthenticatedAs($user);
        $this->assertDatabaseMissing('login_otps', ['user_id' => $user->id]);
        $this->assertNull(session('login_otp_user_id'));
    }

    private function stageUser(User $user): void
    {
        $this->postJson(route('login.otp.channels'), [
            'email' => $user->email,
        ])->assertOk();
    }

    private function sendEmailCode(User $user): string
    {
        $this->stageUser($user);
        $this->postJson(route('login.otp.send'), ['channel' => 'email'])->assertOk();

        $code = '';
        Mail::assertSent(LoginOtpMail::class, function (LoginOtpMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        return $code;
    }
}
