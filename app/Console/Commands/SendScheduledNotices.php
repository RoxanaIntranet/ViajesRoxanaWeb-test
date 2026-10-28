<?php

namespace App\Console\Commands;

use App\Models\AvisoProgramado;
use App\Services\AvisoProgramadoService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class SendScheduledNotices extends Command
{
    protected $signature = 'avisos:enviar-programados';

    protected $description = 'Envía los avisos masivos cuya hora programada ya llegó.';

    public function handle(AvisoProgramadoService $service): int
    {
        $avisos = DB::transaction(function () {
            $pendientes = AvisoProgramado::query()
                ->where('estado', AvisoProgramado::ESTADO_PROGRAMADO)
                ->where('programado_para', '<=', now())
                ->lockForUpdate()
                ->get();

            foreach ($pendientes as $aviso) {
                $aviso->update(['estado' => AvisoProgramado::ESTADO_PROCESANDO]);
            }

            return $pendientes;
        });

        foreach ($avisos as $aviso) {
            try {
                $total = $service->enviar($aviso);
                $aviso->update([
                    'estado' => AvisoProgramado::ESTADO_ENVIADO,
                    'destinatarios_count' => $total,
                    'procesado_at' => now(),
                ]);
            } catch (Throwable $exception) {
                report($exception);
                $aviso->update([
                    'estado' => AvisoProgramado::ESTADO_FALLO,
                    'error' => $exception->getMessage(),
                    'procesado_at' => now(),
                ]);
            }
        }

        return self::SUCCESS;
    }
}
