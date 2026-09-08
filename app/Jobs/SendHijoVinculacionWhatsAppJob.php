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

class SendHijoVinculacionWhatsAppJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $nombreHijo,
    ) {
    }

    public function handle(): void
    {
        if (empty($this->user->phone)) {
            return;
        }

        try {
            $appUrl = rtrim((string) config('app.url'), '/') ?: url('/');

            WhatsAppService::enviarVinculacionHijo(
                $this->user->phone,
                $appUrl,
                $this->user->name,
                $this->nombreHijo
            );
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de vinculación de hijo.', [
                'user_id' => $this->user->id,
                'phone' => $this->user->phone,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
