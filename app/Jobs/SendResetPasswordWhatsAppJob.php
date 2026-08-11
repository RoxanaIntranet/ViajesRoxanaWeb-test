<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendResetPasswordWhatsAppJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public User $user,
        #[\SensitiveParameter] public string $token,
    ) {
    }

    public function handle(): void
    {
        if (empty($this->user->phone)) {
            return;
        }

        try {
            $url = url(route('password.reset', [
                'token' => $this->token,
                'email' => $this->user->getEmailForPasswordReset(),
            ], false));

            WhatsAppService::enviarRestablecerContrasena($this->user->phone, $url);
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de restablecer contraseña.', [
                'user_id' => $this->user->id,
                'phone' => $this->user->phone,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
