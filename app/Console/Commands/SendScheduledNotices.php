<?php

namespace App\Console\Commands;

use App\Models\NfcEnvioProgramado;
use App\Services\NfcItinerarioAvisoService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class SendScheduledNotices extends Command
{
    protected $signature = 'avisos:enviar-programados';

    protected $description = 'Envía las alarmas de modos NFC cuya hora de Perú ya llegó.';

    public function handle(NfcItinerarioAvisoService $avisos): int
    {
        $pendientes = DB::transaction(function () {
            $filas = NfcEnvioProgramado::query()
                ->where('estado', NfcEnvioProgramado::ESTADO_PROGRAMADO)
                ->where('programado_para', '<=', now())
                ->lockForUpdate()
                ->get();

            foreach ($filas as $fila) {
                $fila->update(['estado' => NfcEnvioProgramado::ESTADO_PROCESANDO]);
            }

            return $filas;
        });

        foreach ($pendientes as $fila) {
            $this->disparar($fila, $avisos);
        }

        return self::SUCCESS;
    }

    /**
     * Misma gente y las mismas reglas que «Enviar ahora». No reenvía a quien ya lo recibió hoy.
     */
    private function disparar(NfcEnvioProgramado $fila, NfcItinerarioAvisoService $avisos): void
    {
        try {
            $fila->loadMissing(['grupo', 'itinerario', 'creator']);
            $user = $fila->creator;

            if (! $user || ! $fila->grupo || ! $fila->itinerario) {
                $fila->update([
                    'estado' => NfcEnvioProgramado::ESTADO_FALLO,
                    'error' => 'La alarma ya no tiene grupo, mensaje o administrador.',
                    'procesado_at' => now(),
                ]);

                return;
            }

            $conteo = $avisos->enviarSubgrupos(
                $fila->grupo,
                $fila->itinerario,
                array_map('intval', $fila->subgrupo_ids ?? []),
                $fila->visibility,
                $user,
                false,
                $fila->alcance ?: 'subgrupo',
            );

            $fila->update([
                'estado' => NfcEnvioProgramado::ESTADO_ENVIADO,
                'enviados' => $conteo['enviados'],
                'duplicados' => $conteo['duplicados'],
                'ausentes' => $conteo['ausentes'],
                'omitidos' => $conteo['omitidos'],
                'procesado_at' => now(),
            ]);
        } catch (Throwable $exception) {
            report($exception);
            $fila->update([
                'estado' => NfcEnvioProgramado::ESTADO_FALLO,
                'error' => $exception->getMessage(),
                'procesado_at' => now(),
            ]);
        }
    }
}
