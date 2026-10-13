<?php

namespace App\Jobs;

use App\Models\Notificacion;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendTrazabilidadWhatsAppJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;

    public int $timeout = 30;

    public function __construct(
        public int $hijoId,
        public int $userId,
        public string $telefono,
        public string $mensajeCorto,
        public string $mensajeWhatsApp,
        public string $contexto = 'trazabilidad',
    ) {}

    /**
     * Con QUEUE_CONNECTION=sync, afterResponse evita el 504 de nginx:
     * el POST responde y json.pe corre después. Con database/redis el job
     * entra a la cola en este mismo request (hace falta queue:work).
     *
     * $contexto distingue trazabilidad, ficha pública y mensaje al alumno.
     * Todos registran el resultado en la misma tabla de notificaciones.
     */
    public static function enqueue(
        int $hijoId,
        int $userId,
        string $telefono,
        string $mensajeCorto,
        string $mensajeWhatsApp,
        string $contexto = 'trazabilidad',
    ): void {
        $pending = self::dispatch(
            $hijoId,
            $userId,
            $telefono,
            $mensajeCorto,
            $mensajeWhatsApp,
            $contexto,
        );

        if (config('queue.default') === 'sync') {
            $pending->afterResponse();
        }
    }

    public function handle(): void
    {
        $ok = false;

        try {
            $ok = match ($this->contexto) {
                'ficha-publica-nfc' => WhatsAppService::enviarMensajeFichaPublicaNfc(
                    $this->telefono,
                    $this->mensajeWhatsApp
                ),
                'mensaje-alumno' => WhatsAppService::enviarMensajeAlumno(
                    $this->telefono,
                    $this->mensajeWhatsApp
                ),
                default => WhatsAppService::enviarMensajeTrazabilidad(
                    $this->telefono,
                    $this->mensajeWhatsApp
                ),
            };
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de seguimiento.', [
                'contexto' => $this->contexto,
                'hijo_id' => $this->hijoId,
                'user_id' => $this->userId,
                'phone' => $this->telefono,
                'error' => $exception->getMessage(),
            ]);
        }

        Notificacion::create([
            'hijo_id' => $this->hijoId,
            'user_id' => $this->userId,
            'mensaje' => $this->mensajeCorto,
            'celular' => $this->telefono,
            'estado' => $ok ? 'enviado' : 'fallo',
        ]);
    }
}
