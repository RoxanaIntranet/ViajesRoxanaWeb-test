<?php

namespace App\Jobs;

use App\Mail\EliminacionCuentaMail;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendEliminacionCuentaConfirmacionJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 30;

    public function __construct(
        public string $phone,
        public string $email,
        public string $nombre,
    ) {}

    public function handle(): void
    {
        if (filled($this->phone)) {
            try {
                WhatsAppService::enviarConfirmacionEliminacion($this->phone);
            } catch (\Throwable $exception) {
                Log::error('No se pudo confirmar la eliminación por WhatsApp.', [
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        if (filled($this->email)) {
            try {
                Mail::to($this->email, $this->nombre)->send(
                    new EliminacionCuentaMail($this->nombre, 'confirmacion')
                );
            } catch (\Throwable $exception) {
                Log::error('No se pudo confirmar la eliminación por correo.', [
                    'email' => $this->email,
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }
};
