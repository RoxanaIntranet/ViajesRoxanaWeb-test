<?php

namespace App\Services;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

class NfcAutomaticModeService
{
    /**
     * Envía el aviso del modo activo cuando un administrador o TC abre una pulsera.
     * La llave temporal evita duplicados por doble toque o recarga del navegador.
     *
     * @return array{status:string,mode:?array,message:string}|null
     */
    public function handle(PulseraNfc $pulsera, ?User $scanner): ?array
    {
        if ((! $scanner?->isAdmin() && ! $scanner?->isTc()) || ! Schema::hasTable('nfc_modes')) {
            return null;
        }

        $mode = NfcMode::query()->where('is_active', true)->latest('activated_at')->first();

        if (! $mode) {
            return null;
        }

        $modeData = ['id' => $mode->id, 'name' => $mode->name, 'color' => $mode->color];
        $hijo = $pulsera->hijo ?? $pulsera->equipaje?->hijo;
        if (! $hijo) {
            return [
                'status' => 'failed',
                'mode' => $modeData,
                'message' => 'No se pudo enviar: la ficha todavía no tiene un alumno vinculado.',
            ];
        }

        $inscripcion = app(TripTrackingService::class)->enrollment($hijo);
        $lockKey = "nfc-auto-mode:{$mode->id}:pulsera:{$pulsera->id}";

        if (! Cache::add($lockKey, true, now()->addSeconds(45))) {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este escaneo ya fue procesado hace unos segundos.',
            ];
        }

        try {
            return $this->dispatchToChild($mode, $hijo, $scanner, $pulsera, $inscripcion);
        } catch (Throwable $exception) {
            Log::error('No se pudo procesar el modo NFC automático.', [
                'mode_id' => $mode->id,
                'pulsera_id' => $pulsera->id,
                'hijo_id' => $hijo->id,
                'scanner_id' => $scanner->id,
                'error' => $exception->getMessage(),
            ]);

            return [
                'status' => 'failed',
                'mode' => $modeData,
                'message' => 'No se pudo programar el WhatsApp. Vuelve a escanear en unos segundos.',
            ];
        }
    }

    /**
     * Registra un punto de control y encola los avisos de una familia.
     * Se usa tanto para un escaneo físico como para un envío grupal.
     * El mismo evento solo se envía una vez por estudiante y día, salvo reenvío manual.
     *
     * @return array{status:string,mode:array,message:string}
     */
    public function dispatchToChild(
        NfcMode $mode,
        Hijo $hijo,
        ?User $scanner,
        ?PulseraNfc $pulsera = null,
        ?Inscripcion $inscripcion = null,
        bool $forceResend = false,
    ): array {
        $inscripcion ??= app(TripTrackingService::class)->enrollment($hijo);
        $groupId = $inscripcion?->grupo_id;
        $modeData = ['id' => $mode->id, 'name' => $mode->name, 'color' => $mode->color];
        $eventDate = today()->toDateString();

        if ($inscripcion?->trip_attendance_status === Inscripcion::NO_ASISTE_VIAJE) {
            return [
                'status' => NfcModeScan::STATUS_ABSENT_TRIP,
                'mode' => $modeData,
                'message' => 'El estudiante figura como ausente durante todo este viaje.',
            ];
        }

        $history = NfcModeScan::query()
            ->where('nfc_mode_id', $mode->id)
            ->where('hijo_id', $hijo->id)
            ->whereDate('created_at', $eventDate)
            ->when($groupId, fn ($query) => $query->where('grupo_id', $groupId), fn ($query) => $query->whereNull('grupo_id'));

        if ((clone $history)->where('status', NfcModeScan::STATUS_SKIPPED_ACTIVITY)->exists()) {
            return [
                'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY,
                'mode' => $modeData,
                'message' => 'El estudiante no participa en esta actividad.',
            ];
        }

        if (! $forceResend && (clone $history)->where(fn ($query) => $query
            ->whereIn('status', [NfcModeScan::STATUS_QUEUED, NfcModeScan::STATUS_RECORDED, 'skipped'])
            ->orWhere('recipients', '>', 0))->exists()) {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este evento ya fue registrado para el estudiante.',
            ];
        }

        $dispatchLock = "nfc-event-day:{$mode->id}:child:{$hijo->id}:group:".($groupId ?: 0).":{$eventDate}";
        if (! $forceResend && ! Cache::add($dispatchLock, true, now()->addMinute())) {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este evento ya está siendo procesado para el estudiante.',
            ];
        }

        $hijo->loadMissing(['user', 'contactosEmergencia']);
        $scan = NfcModeScan::create([
            'nfc_mode_id' => $mode->id, 'pulsera_nfc_id' => $pulsera?->id,
            'hijo_id' => $hijo->id, 'grupo_id' => $groupId,
            'visibility' => $mode->visibility ?? 'internal', 'checkpoint_name' => $mode->name,
            'scanned_by' => $scanner?->id, 'status' => NfcModeScan::STATUS_RECORDED, 'recipients' => 0,
            'detail' => $forceResend
                ? 'Reenvío manual registrado'
                : ($pulsera ? 'Escaneo registrado' : 'Envío grupal registrado'),
        ]);
        $recipients = collect();
        $add = function ($phone, $name) use ($recipients) {
            $phone = WhatsAppService::formatPhoneE164((string) $phone);
            if ($phone !== '' && ! $recipients->has($phone)) {
                $recipients->put($phone, $name);
            }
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
        $mapUrl = $pulsera?->esMaleta()
            ? (string) ($inscripcion?->grupo?->url_mapa_equipaje ?? '')
            : (($inscripcion?->subgrupo?->gps_activo ?? true)
                ? (string) ($inscripcion?->subgrupo?->url_mapa ?? '')
                : '');
        $sent = 0;
        $parentPhone = WhatsAppService::formatPhoneE164((string) ($hijo->user?->phone ?? ''));
        $subgrupoId = $inscripcion?->subgrupo_id ? (int) $inscripcion->subgrupo_id : null;
        foreach ($recipients as $phone => $name) {
            try {
                $message = WhatsAppService::armarMensajeSeguimiento(
                    $mode->message, $name, $hijo->nombres,
                    $inscripcion?->grupo?->nombre ?? '', $inscripcion?->subgrupo?->nombre ?? '', $mapUrl,
                );
                // Sin el subgrupo, Monitoreo no ve el aviso: filtra notificaciones por ese id.
                // El teléfono va como clave de la colección: si es solo dígitos, PHP lo guarda como int.
                $esPadre = WhatsAppService::formatPhoneE164((string) $phone) === $parentPhone;
                SendTrazabilidadWhatsAppJob::enqueue(
                    $hijo->id,
                    (int) $hijo->user_id,
                    (string) $phone,
                    $mode->message,
                    $message,
                    'ficha-publica-nfc',
                    $esPadre ? 'padre' : 'emergencia',
                    $subgrupoId,
                    [$hijo->id],
                );
                $sent++;
            } catch (Throwable) {
                Log::warning('No se pudo encolar un aviso NFC.', ['scan_id' => $scan->id]);
            }
        }
        $status = $recipients->isEmpty() ? 'skipped' : ($sent === $recipients->count() ? 'queued' : 'failed');
        $scan->update(['status' => $status, 'recipients' => $sent, 'detail' => $sent.' avisos en cola']);

        // Solo la pulsera del alumno. La maleta y el envío por grupo no confirman que él estuvo.
        if ($pulsera && ! $pulsera->esMaleta()) {
            PresenciaViaje::marcarAsistioPorEscaneo($hijo->id, $scanner?->id);
        }

        return ['status' => $status, 'mode' => $modeData,
            'message' => $sent ? "Escaneo registrado. {$sent} avisos en cola para la familia." : 'Escaneo registrado; no se pudo encolar ningún aviso.'];
    }
}
