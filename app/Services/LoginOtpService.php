<?php

namespace App\Services;

use App\Mail\LoginOtpMail;
use App\Models\LoginOtp;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

class LoginOtpService
{
    public const EXPIRES_IN_MINUTES = 5;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_AFTER_SECONDS = 60;

    public function __construct(
        private readonly WhatsAppService $whatsAppService
    ) {}

    /**
     * Crea un único código vigente y confirma que el proveedor aceptó el envío.
     *
     * @return array{expires_at: string, destination: string}
     */
    public function issueAndSend(User $user, string $channel): array
    {
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = now()->addMinutes(self::EXPIRES_IN_MINUTES);

        $otp = DB::transaction(fn () => LoginOtp::query()->updateOrCreate(
            ['user_id' => $user->id],
            [
                'code_hash' => Hash::make($code),
                'channel' => $channel,
                'attempts' => 0,
                'expires_at' => $expiresAt,
            ]
        ));

        try {
            $sent = $channel === 'email'
                ? $this->sendEmail($user, $code)
                : $this->whatsAppService->enviarCodigoAcceso(
                    $user->phone,
                    $code,
                    self::EXPIRES_IN_MINUTES
                );
        } catch (\Throwable $exception) {
            $otp->delete();

            throw new RuntimeException('No se pudo enviar el código en este momento.', previous: $exception);
        }

        if (! $sent) {
            $otp->delete();

            throw new RuntimeException('No se pudo enviar el código en este momento.');
        }

        return [
            'expires_at' => $expiresAt->toIso8601String(),
            'destination' => $channel === 'email'
                ? $this->maskEmail($user->email)
                : $this->maskPhone($user->phone),
        ];
    }

    /**
     * @return array{status: string, attempts_remaining?: int}
     */
    public function verify(User $user, string $code): array
    {
        return DB::transaction(function () use ($user, $code) {
            $otp = LoginOtp::query()
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (! $otp) {
                return ['status' => 'missing'];
            }

            if ($otp->expires_at->isPast()) {
                $otp->delete();

                return ['status' => 'expired'];
            }

            if (Hash::check($code, $otp->code_hash)) {
                $otp->delete();

                return ['status' => 'verified'];
            }

            $attempts = $otp->attempts + 1;

            if ($attempts >= self::MAX_ATTEMPTS) {
                $otp->delete();

                return ['status' => 'exhausted', 'attempts_remaining' => 0];
            }

            // Actualizamos solo el contador; la vigencia original no se extiende ni se reescribe.
            DB::table('login_otps')
                ->where('id', $otp->id)
                ->update([
                    'attempts' => $attempts,
                    'updated_at' => now(),
                ]);

            return [
                'status' => 'incorrect',
                'attempts_remaining' => self::MAX_ATTEMPTS - $attempts,
            ];
        });
    }

    public function maskEmail(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $visible = mb_substr($local, 0, min(2, mb_strlen($local)));

        return $visible.str_repeat('*', max(3, mb_strlen($local) - mb_strlen($visible))).'@'.$domain;
    }

    public function maskPhone(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone);
        $lastDigits = substr($digits, -3);
        $countryCode = strlen($digits) >= 11 ? substr($digits, 0, 2) : '51';

        return "+{$countryCode} *** *** {$lastDigits}";
    }

    private function sendEmail(User $user, string $code): bool
    {
        Mail::to($user->email, $user->name)->send(
            new LoginOtpMail($user, $code, self::EXPIRES_IN_MINUTES)
        );

        return true;
    }
}
