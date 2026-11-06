<?php

namespace App\Services;

use App\Mail\AutorizacionOtpMail;
use App\Models\Autorizacion;
use App\Models\AutorizacionOtp;
use App\Models\AutorizacionRespuesta;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Código de un solo uso para confirmar una autorización.
 * Vive aparte de login_otps: confirmar un sí no debe pisar ni servir como código de entrada.
 */
class AutorizacionOtpService
{
    public const EXPIRES_IN_MINUTES = 5;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_AFTER_SECONDS = 60;

    /**
     * @return array{channel: string, destination: string, resend_after: int}
     */
    public function issueAndSend(User $user, AutorizacionRespuesta $respuesta, string $channel): array
    {
        $this->assertChannel($user, $channel);

        $existing = AutorizacionOtp::query()->where('user_id', $user->id)->first();

        if (
            $existing
            && (int) $existing->autorizacion_respuesta_id === (int) $respuesta->id
            && $existing->updated_at->gt(now()->subSeconds(self::RESEND_AFTER_SECONDS))
        ) {
            throw ValidationException::withMessages([
                'channel' => 'Espera un momento para pedir otro código.',
            ]);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = now()->addMinutes(self::EXPIRES_IN_MINUTES);

        $otp = DB::transaction(fn () => AutorizacionOtp::query()->updateOrCreate(
            ['user_id' => $user->id],
            [
                'autorizacion_respuesta_id' => $respuesta->id,
                'code_hash' => Hash::make($code),
                'channel' => $channel,
                'attempts' => 0,
                'expires_at' => $expiresAt,
            ]
        ));

        try {
            $sent = $channel === 'email'
                ? $this->sendEmail($user, $respuesta, $code)
                : WhatsAppService::enviarCodigoAutorizacion(
                    (string) $user->phone,
                    $code,
                    self::EXPIRES_IN_MINUTES,
                    $respuesta->nombre_hijo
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
            'channel' => $channel,
            'destination' => $channel === 'email'
                ? $this->maskEmail((string) $user->email)
                : $this->maskPhone((string) $user->phone),
            'resend_after' => self::RESEND_AFTER_SECONDS,
        ];
    }

    /**
     * @return array{status: string, channel?: string, attempts_remaining?: int}
     */
    public function verify(User $user, AutorizacionRespuesta $respuesta, string $code): array
    {
        return DB::transaction(function () use ($user, $respuesta, $code) {
            $otp = AutorizacionOtp::query()
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (! $otp || (int) $otp->autorizacion_respuesta_id !== (int) $respuesta->id) {
                return ['status' => 'missing'];
            }

            if ($otp->expires_at->isPast()) {
                $otp->delete();

                return ['status' => 'expired'];
            }

            if (Hash::check($code, $otp->code_hash)) {
                $channel = $otp->channel;
                $otp->delete();

                return ['status' => 'verified', 'channel' => $channel];
            }

            $attempts = $otp->attempts + 1;

            if ($attempts >= self::MAX_ATTEMPTS) {
                $otp->delete();

                return ['status' => 'exhausted', 'attempts_remaining' => 0];
            }

            DB::table('autorizacion_otps')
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

    public function canalesDisponibles(User $user): array
    {
        return [
            'whatsapp' => filled($user->phone) ? $this->maskPhone((string) $user->phone) : null,
            'email' => filled($user->email) ? $this->maskEmail((string) $user->email) : null,
        ];
    }

    public function mensajeEstado(array $verificacion): string
    {
        return match ($verificacion['status'] ?? '') {
            'expired' => 'El código venció. Pide otro.',
            'exhausted' => 'Demasiados intentos. Pide un código nuevo.',
            'incorrect' => 'El código no coincide. Te quedan '.($verificacion['attempts_remaining'] ?? 0).' intentos.',
            default => 'Pide un código nuevo.',
        };
    }

    private function assertChannel(User $user, string $channel): void
    {
        if ($channel === 'whatsapp' && blank($user->phone)) {
            throw ValidationException::withMessages([
                'channel' => 'Tu cuenta no tiene un WhatsApp para recibir el código.',
            ]);
        }

        if ($channel === 'email' && blank($user->email)) {
            throw ValidationException::withMessages([
                'channel' => 'Tu cuenta no tiene un correo para recibir el código.',
            ]);
        }

        if (! in_array($channel, ['whatsapp', 'email'], true)) {
            throw ValidationException::withMessages([
                'channel' => 'Elige WhatsApp o correo.',
            ]);
        }
    }

    private function sendEmail(User $user, AutorizacionRespuesta $respuesta, string $code): bool
    {
        $respuesta->loadMissing('version');

        Mail::to($user->email, $user->name)->send(
            new AutorizacionOtpMail(
                $user,
                $respuesta->nombre_hijo,
                $code,
                self::EXPIRES_IN_MINUTES,
                $respuesta->version?->finalidad === Autorizacion::ELIMINAR_CUENTA,
            )
        );

        return true;
    }

    private function maskEmail(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $visible = mb_substr($local, 0, min(2, mb_strlen($local)));

        return $visible.str_repeat('*', max(3, mb_strlen($local) - mb_strlen($visible))).'@'.$domain;
    }

    private function maskPhone(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone) ?? '';
        $lastDigits = substr($digits, -3);
        $countryCode = strlen($digits) >= 11 ? substr($digits, 0, 2) : '51';

        return "+{$countryCode} *** *** {$lastDigits}";
    }
}
