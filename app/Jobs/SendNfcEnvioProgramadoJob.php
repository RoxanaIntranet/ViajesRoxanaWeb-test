<?php

namespace App\Jobs;

use App\Models\NfcEnvioProgramado;
use App\Services\NfcItinerarioAvisoService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Espera en la misma cola que el resto de WhatsApp hasta la hora de Perú.
 * queue:work, que Supervisor ya mantiene en DigitalOcean, lo toma solo.
 */
class SendNfcEnvioProgramadoJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $timeout = 120;

    public function __construct(public int $envioId) {}

    public function handle(NfcItinerarioAvisoService $avisos): void
    {
        $fila = NfcEnvioProgramado::query()->find($this->envioId);

        if (! $fila) {
            return;
        }

        $avisos->procesarProgramado($fila);
    }
}
