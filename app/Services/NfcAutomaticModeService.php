<?php

namespace App\Services;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\NfcMode;
use App\Models\PresenciaViaje;
use App\Models\NfcModeScan;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

class NfcAutomaticModeService
{
    /**
     * Envía el aviso del modo activo cuando un administrador abre una pulsera.
     * La llave temporal evita duplicados por doble toque o recarga del navegador.
     *
     * @return array{status:string,mode:?array,message:string}|null
     */
    public function handle(PulseraNfc $pulsera, ?User $scanner): ?array
    {
        if (! $scanner?->isAdmin() || $pulsera->esMaleta() || ! Schema::hasTable('nfc_modes')) {
            return null;
        }

        $mode = NfcMode::query()->where('is_active', true)->latest('activated_at')->first();

        if (! $mode) {
            return null;
        }

        $modeData = ['id' => $mode->id, 'name' => $mode->name, 'color' => $mode->color];
        $lockKey = "nfc-auto-mode:{$mode->id}:pulsera:{$pulsera->id}";

        if (! Cache::add($lockKey, true, now()->addSeconds(45))) {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este escaneo ya fue procesado hace unos segundos.',
            ];
        }

        $hijo = $pulsera->hijo()
            ->with([
                'user:id,name,phone',
                'inscripciones' => fn ($query) => $query
                    ->latest()
                    ->limit(1)
                    ->with(['grupo:id,nombre', 'subgrupo:id,nombre']),
            ])
            ->first();

        if (! $hijo?->user || ! filled($hijo->user->phone)) {
            $this->record($mode, $pulsera, $hijo?->id, $scanner, 'skipped', 0, 'Sin teléfono del padre');

            return [
                'status' => 'skipped',
                'mode' => $modeData,
                'message' => 'No se envió: el estudiante no tiene un teléfono de padre disponible.',
            ];
        }

        $telefono = WhatsAppService::formatPhoneE164((string) $hijo->user->phone);
        if ($telefono === '') {
            $this->record($mode, $pulsera, $hijo->id, $scanner, 'skipped', 0, 'Teléfono no válido');

            return [
                'status' => 'skipped',
                'mode' => $modeData,
                'message' => 'No se envió: el teléfono registrado no es válido.',
            ];
        }

        $inscripcion = $hijo->inscripciones->first();
        $mensajeWhatsApp = WhatsAppService::armarMensajeSeguimiento(
            $mode->message,
            $hijo->user->name ?: 'apoderado',
            (string) $hijo->nombres,
            (string) ($inscripcion?->grupo?->nombre ?? 'Viaje'),
            (string) ($inscripcion?->subgrupo?->nombre ?? ''),
            '',
        );

        try {
            SendTrazabilidadWhatsAppJob::enqueue(
                $hijo->id,
                (int) $hijo->user_id,
                $telefono,
                $mode->message,
                $mensajeWhatsApp,
                'ficha-publica-nfc',
                'padre',
                $inscripcion?->subgrupo_id ? (int) $inscripcion->subgrupo_id : null,
                [$hijo->id],
            );

            $this->record($mode, $pulsera, $hijo->id, $scanner, 'queued', 1, 'WhatsApp en cola');
            PresenciaViaje::marcarEnBusPorAviso($hijo->id, $scanner->id);

            return [
                'status' => 'queued',
                'mode' => $modeData,
                'message' => "Aviso de {$mode->name} enviado al padre de {$hijo->nombres}.",
            ];
        } catch (Throwable $exception) {
            Cache::forget($lockKey);
            $this->record($mode, $pulsera, $hijo->id, $scanner, 'failed', 0, 'No se pudo encolar');
            Log::error('No se pudo procesar el modo NFC automático.', [
                'mode_id' => $mode->id,
                'pulsera_id' => $pulsera->id,
                'hijo_id' => $hijo->id,
                'error' => $exception->getMessage(),
            ]);

            return [
                'status' => 'failed',
                'mode' => $modeData,
                'message' => 'No se pudo enviar el aviso automático. Puedes usar el envío manual.',
            ];
        }
    }

    private function record(
        NfcMode $mode,
        PulseraNfc $pulsera,
        ?int $hijoId,
        User $scanner,
        string $status,
        int $recipients,
        string $detail,
    ): void {
        NfcModeScan::create([
            'nfc_mode_id' => $mode->id,
            'pulsera_nfc_id' => $pulsera->id,
            'hijo_id' => $hijoId,
            'scanned_by' => $scanner->id,
            'status' => $status,
            'recipients' => $recipients,
            'detail' => $detail,
        ]);
    }
}
