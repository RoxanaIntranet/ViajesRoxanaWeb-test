<?php

namespace App\Jobs;

use App\Mail\EliminacionCuentaMail;
use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use App\Services\WhatsAppService;
use Illuminate\Support\Facades\Mail;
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

        $url = route('mis-autorizaciones.show', $respuesta);
        $usuario = $respuesta->hijo->user;

        try {
            if ($respuesta->version?->finalidad === Autorizacion::ELIMINAR_CUENTA) {
                WhatsAppService::enviarAvisoEliminacion($phone, $url);
            } else {
                WhatsAppService::enviarAvisoAutorizacion(
                    $phone,
                    (string) $usuario->name,
                    $respuesta->nombre_hijo,
                    (string) $respuesta->version?->titulo,
                    $url
                );
            }
        } catch (\Throwable $exception) {
            Log::error('No se pudo avisar la autorización por WhatsApp.', [
                'respuesta_id' => $respuesta->id,
                'error' => $exception->getMessage(),
            ]);
        }

        // El correo repite los pasos. El código, si lo pide por correo, sale en otro mensaje.
        if ($respuesta->version?->finalidad === Autorizacion::ELIMINAR_CUENTA && filled($usuario->email)) {
            try {
                Mail::to($usuario->email, $usuario->name)->send(
                    new EliminacionCuentaMail((string) $usuario->name, 'aviso', $url)
                );
            } catch (\Throwable $exception) {
                Log::error('No se pudo avisar la eliminación por correo.', [
                    'respuesta_id' => $respuesta->id,
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }
}
