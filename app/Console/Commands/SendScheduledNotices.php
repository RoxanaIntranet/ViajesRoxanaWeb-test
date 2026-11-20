<?php

namespace App\Console\Commands;

use App\Models\NfcEnvioProgramado;
use App\Services\NfcItinerarioAvisoService;
use Illuminate\Console\Command;

class SendScheduledNotices extends Command
{
    protected $signature = 'avisos:enviar-programados';

    protected $description = 'Envía las alarmas de modos NFC cuya hora de Perú ya llegó y el job de la cola no alcanzó a tomar.';

    public function handle(NfcItinerarioAvisoService $avisos): int
    {
        $pendientes = NfcEnvioProgramado::query()
            ->where('estado', NfcEnvioProgramado::ESTADO_PROGRAMADO)
            ->where('programado_para', '<=', now())
            ->orderBy('id')
            ->get();

        foreach ($pendientes as $fila) {
            $avisos->procesarProgramado($fila);
        }

        return self::SUCCESS;
    }
}
