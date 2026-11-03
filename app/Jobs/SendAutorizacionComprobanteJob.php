<?php

namespace App\Jobs;

use App\Models\AutorizacionRespuesta;
use App\Services\AutorizacionPdf;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class SendAutorizacionComprobanteJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 90;

    public function __construct(public int $respuestaId) {}

    public function handle(AutorizacionPdf $pdf): void
    {
        $respuesta = AutorizacionRespuesta::query()
            ->with(['hijo.user', 'version'])
            ->find($this->respuestaId);

        $phone = $respuesta?->hijo?->user?->phone;

        if (! $respuesta || $respuesta->estado === AutorizacionRespuesta::PENDIENTE || blank($phone)) {
            return;
        }

        $bytes = null;

        try {
            if ($respuesta->pdf_path && Storage::disk('local')->exists($respuesta->pdf_path)) {
                $bytes = Storage::disk('local')->get($respuesta->pdf_path);
            } else {
                $pdf->guardar($respuesta);
                $bytes = Storage::disk('local')->get($respuesta->pdf_path);
            }
        } catch (\Throwable $exception) {
            Log::error('No se pudo leer el comprobante de autorización.', [
                'respuesta_id' => $respuesta->id,
                'error' => $exception->getMessage(),
            ]);
        }

        try {
            WhatsAppService::enviarComprobanteAutorizacion(
                $phone,
                (string) $respuesta->hijo->user->name,
                $respuesta->nombre_hijo,
                (string) $respuesta->version?->titulo,
                $respuesta->etiquetaRespuesta(),
                is_string($bytes) ? $bytes : null,
                'comprobante-'.$respuesta->codigo.'.pdf'
            );
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar el comprobante de autorización.', [
                'respuesta_id' => $respuesta->id,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
