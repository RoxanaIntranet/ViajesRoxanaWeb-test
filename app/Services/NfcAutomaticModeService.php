<?php

namespace App\Services;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\NfcMode;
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
        if (! $scanner?->isAdmin() || ! Schema::hasTable('nfc_modes')) {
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

        $hijo = $pulsera->hijo ?? $pulsera->equipaje?->hijo;
        if (!$hijo) return null;
        $inscripcion = app(TripTrackingService::class)->enrollment($hijo);
        $scan = NfcModeScan::create([
            'nfc_mode_id' => $mode->id, 'pulsera_nfc_id' => $pulsera->id,
            'hijo_id' => $hijo->id, 'grupo_id' => $inscripcion?->grupo_id,
            'visibility' => $mode->visibility ?? 'internal', 'checkpoint_name' => $mode->name,
            'scanned_by' => $scanner->id, 'status' => 'recorded', 'recipients' => 0,
            'detail' => 'Escaneo registrado',
        ]);
        $recipients = collect();
        $add = function ($phone, $name) use ($recipients) {
            $phone = WhatsAppService::formatPhoneE164((string) $phone);
            if ($phone !== '' && !$recipients->has($phone)) $recipients->put($phone, $name);
        };
        $add($hijo->user?->phone, $hijo->user?->name ?: 'apoderado');
        // Los avisos automáticos se limitan al titular y al contacto adicional 1.
        // Los demás números quedan disponibles para llamadas si los anteriores no responden.
        $firstEmergencyContact = $hijo->contactosEmergencia->first();
        if ($firstEmergencyContact) {
            $add($firstEmergencyContact->telefono, $firstEmergencyContact->nombre);
        } elseif ($legacyPhone = collect($hijo->nums_emergencia ?? [])->first()) {
            $add($legacyPhone, 'contacto adicional 1');
        }
        $mapUrl = app(GpsService::class)->mapUrl($inscripcion?->grupo);
        $sent = 0;
        foreach ($recipients as $phone => $name) {
            try {
                $message = WhatsAppService::armarMensajeSeguimiento(
                    $mode->message, $name, $hijo->nombres,
                    $inscripcion?->grupo?->nombre ?? '', $inscripcion?->subgrupo?->nombre ?? '', $mapUrl,
                );
                SendTrazabilidadWhatsAppJob::enqueue($hijo->id, $hijo->user_id, (string) $phone, $mode->message, $message, 'ficha-publica-nfc');
                $sent++;
            } catch (Throwable) {
                Log::warning('No se pudo encolar un aviso NFC.', ['scan_id' => $scan->id]);
            }
        }
        $status = $recipients->isEmpty() ? 'skipped' : ($sent === $recipients->count() ? 'queued' : 'failed');
        $scan->update(['status' => $status, 'recipients' => $sent, 'detail' => $sent.' avisos en cola']);
        return ['status' => $status, 'mode' => $modeData,
            'message' => $sent ? "Escaneo registrado. {$sent} avisos en cola para la familia." : 'Escaneo registrado; no se pudo encolar ningún aviso.'];
    }
}
