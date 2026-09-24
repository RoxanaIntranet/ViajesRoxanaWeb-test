<?php

namespace App\Jobs;

use App\Models\Hijo;
use App\Services\FichasCompletasPdf;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendFichasCompletasWhatsAppJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 90;

    public function __construct(public Hijo $hijo)
    {
    }

    public function handle(): void
    {
        $hijo = $this->hijo->fresh(['user', 'contactosEmergencia', 'saludFicha', 'nutricionFicha']);

        if (! $hijo || empty($hijo->user?->phone)) {
            return;
        }

        $pdf = null;
        $filename = null;

        try {
            $pdf = FichasCompletasPdf::bytes($hijo);
            $filename = FichasCompletasPdf::filename($hijo);
        } catch (\Throwable $exception) {
            Log::error('No se pudo generar el PDF de fichas completas.', [
                'hijo_id' => $hijo->id,
                'error' => $exception->getMessage(),
            ]);
        }

        try {
            WhatsAppService::enviarFichasCompletas(
                $hijo->user->phone,
                $hijo->user->name,
                $hijo->nombres,
                $pdf,
                $filename
            );
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de fichas completas.', [
                'user_id' => $hijo->user->id,
                'phone' => $hijo->user->phone,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
