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

class SendWelcomeWhatsAppJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public User $user
    ) {
    }

    public function handle(): void
    {
        try {
            WhatsAppService::enviarWhatsApp($this->user->phone, $this->user->email);
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de bienvenida tras el registro.', [
                'user_id' => $this->user->id,
                'phone' => $this->user->phone,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
