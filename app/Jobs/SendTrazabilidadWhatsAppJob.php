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
        public ?int $notificacionId = null,
    ) {}

    /**
     * Con QUEUE_CONNECTION=sync, afterResponse evita el 504 de nginx:
     * el POST responde y json.pe corre después. Con database/redis el job
     * entra a la cola en este mismo request (hace falta queue:work).
     *
     * $contexto distingue trazabilidad, ficha pública y mensaje al alumno.
     * La fila nace en `encolado` para que el monitoreo vea el aviso antes de json.pe.
     * No usa `pendiente`: ese estado lo toma el comando Twilio de asistencia NFC.
     *
     * $hijosIds cubre a los hermanos de un mismo WhatsApp. El envío sigue siendo uno.
     */
    public static function enqueue(
        int $hijoId,
        int $userId,
        string $telefono,
        string $mensajeCorto,
        string $mensajeWhatsApp,
        string $contexto = 'trazabilidad',
        ?string $destinatario = null,
        ?int $subgrupoId = null,
        array $hijosIds = [],
    ): void {
        $cubiertos = array_values(array_unique(array_map(
            'intval',
            $hijosIds !== [] ? $hijosIds : [$hijoId]
        )));

        $notificacion = Notificacion::create([
            'hijo_id' => $hijoId,
            'user_id' => $userId,
            'mensaje' => $mensajeCorto,
            'celular' => $telefono,
            'estado' => 'encolado',
            'contexto' => $contexto,
            'destinatario' => $destinatario,
            'subgrupo_id' => $subgrupoId,
            'hijos_ids' => $cubiertos,
        ]);

        $pending = self::dispatch(
            $hijoId,
            $userId,
            $telefono,
            $mensajeCorto,
            $mensajeWhatsApp,
            $contexto,
            $notificacion->id,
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

        $this->registrarResultado($ok);
    }

    public function failed(?\Throwable $exception): void
    {
        if (! $this->notificacionId) {
            return;
        }

        Notificacion::query()
            ->whereKey($this->notificacionId)
            ->where('estado', 'encolado')
            ->update(['estado' => 'fallo']);
    }

    /**
     * Cierra la fila creada al encolar. Si el job es anterior a ese cambio, la crea aquí.
     */
    private function registrarResultado(bool $ok): void
    {
        $estado = $ok ? 'enviado' : 'fallo';

        if ($this->notificacionId) {
            $actualizadas = Notificacion::query()
                ->whereKey($this->notificacionId)
                ->update(['estado' => $estado]);

            if ($actualizadas > 0) {
                return;
            }
        }

        Notificacion::create([
            'hijo_id' => $this->hijoId,
            'user_id' => $this->userId,
            'mensaje' => $this->mensajeCorto,
            'celular' => $this->telefono,
            'estado' => $estado,
            'contexto' => $this->contexto,
            'hijos_ids' => [$this->hijoId],
        ]);
    }
}
