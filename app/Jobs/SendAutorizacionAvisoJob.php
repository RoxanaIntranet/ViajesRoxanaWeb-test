<?php

namespace App\Jobs;

use App\Models\AutorizacionRespuesta;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendAutorizacionAvisoJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 30;

    public function __construct(public int $respuestaId) {}

    public function handle(): void
    {
        $respuesta = AutorizacionRespuesta::query()
            ->with(['hijo.user', 'version'])
            ->find($this->respuestaId);

        $phone = $respuesta?->hijo?->user?->phone;

        if (! $respuesta || $respuesta->estado !== AutorizacionRespuesta::PENDIENTE || blank($phone)) {
            return;
        }

        try {
            WhatsAppService::enviarAvisoAutorizacion(
                $phone,
                (string) $respuesta->hijo->user->name,
                $respuesta->nombre_hijo,
                (string) $respuesta->version?->titulo,
                route('mis-autorizaciones.show', $respuesta)
            );
        } catch (\Throwable $exception) {
            Log::error('No se pudo avisar la autorización por WhatsApp.', [
                'respuesta_id' => $respuesta->id,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
