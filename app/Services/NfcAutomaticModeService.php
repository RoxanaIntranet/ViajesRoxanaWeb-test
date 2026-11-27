<?php

namespace App\Services;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

class NfcAutomaticModeService
{
    /**
     * Envía el aviso vivo del subgrupo del alumno.
     * No hay un modo global: el bus que no está marcado no manda WhatsApp.
     *
     * @return array{status:string,mode:?array,message:string}|null
     */
    public function handle(PulseraNfc $pulsera, ?User $scanner): ?array
    {
        if ((! $scanner?->isAdmin() && ! $scanner?->isTc()) || ! Schema::hasTable('nfc_avisos_subgrupo')) {
            return null;
        }

        $hijo = $pulsera->hijo ?? $pulsera->equipaje?->hijo;
        if (! $hijo) {
            return [
                'status' => 'failed',
                'mode' => null,
                'message' => 'No se pudo enviar: la ficha todavía no tiene un alumno vinculado.',
            ];
        }

        $inscripcion = app(TripTrackingService::class)->enrollment($hijo);
        $aviso = $this->avisoDelSubgrupo($inscripcion);
        if (! $aviso?->itinerario) {
            return null;
        }

        $lockKey = "nfc-auto-itinerario:{$aviso->grupo_itinerario_id}:pulsera:{$pulsera->id}";
        if (! Cache::add($lockKey, true, now()->addSeconds(45))) {
            return [
                'status' => 'duplicate',
                'mode' => ['id' => $aviso->grupo_itinerario_id, 'name' => $aviso->itinerario->etiquetaCorta(), 'color' => 'red'],
                'message' => 'Este escaneo ya fue procesado hace unos segundos.',
            ];
        }

        try {
            return $this->dispatchItinerario($aviso->itinerario, $aviso->visibility, $hijo, $scanner, $pulsera, $inscripcion);
        } catch (Throwable $exception) {
            Log::error('No se pudo procesar el aviso NFC del subgrupo.', [
                'itinerario_id' => $aviso->grupo_itinerario_id,
                'subgrupo_id' => $aviso->subgrupo_id,
                'pulsera_id' => $pulsera->id,
                'hijo_id' => $hijo->id,
                'scanner_id' => $scanner->id,
                'error' => $exception->getMessage(),
            ]);

            return [
                'status' => 'failed',
                'mode' => ['id' => $aviso->grupo_itinerario_id, 'name' => $aviso->itinerario->etiquetaCorta(), 'color' => 'red'],
                'message' => 'No se pudo programar el WhatsApp. Vuelve a escanear en unos segundos.',
            ];
        }
    }

    /**
     * @return array{status:string,mode:array,message:string}
     */
    public function dispatchItinerario(
        GrupoItinerario $item,
        string $visibility,
        Hijo $hijo,
        ?User $scanner,
        ?PulseraNfc $pulsera = null,
        ?Inscripcion $inscripcion = null,
        bool $forceResend = false,
    ): array {
        return $this->enviarAviso([
            'mode_id' => null,
            'itinerario_id' => $item->id,
            'name' => $item->etiquetaCorta(),
            'message' => (string) $item->mensaje,
            'visibility' => $visibility,
            'usar_plantilla' => $item->usaPlantilla(),
            'color' => 'red',
        ], $hijo, $scanner, $pulsera, $inscripcion, $forceResend);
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
        return $this->enviarAviso([
            'mode_id' => $mode->id,
            'itinerario_id' => null,
            'name' => $mode->name,
            'message' => (string) $mode->message,
            'visibility' => $mode->visibility ?? 'internal',
            'color' => $mode->color,
        ], $hijo, $scanner, $pulsera, $inscripcion, $forceResend);
    }

    /**
     * @param  array{mode_id:?int,itinerario_id:?int,name:string,message:string,visibility:string,color:string,usar_plantilla?:bool}  $evento
     * @return array{status:string,mode:array,message:string}
     */
    private function enviarAviso(
        array $evento,
        Hijo $hijo,
        ?User $scanner,
        ?PulseraNfc $pulsera,
        ?Inscripcion $inscripcion,
        bool $forceResend,
    ): array {
        $inscripcion ??= app(TripTrackingService::class)->enrollment($hijo);
        $groupId = $inscripcion?->grupo_id;
        $modeData = ['id' => $evento['itinerario_id'] ?? $evento['mode_id'], 'name' => $evento['name'], 'color' => $evento['color']];
        $eventDate = today()->toDateString();

        if ($inscripcion?->trip_attendance_status === Inscripcion::NO_ASISTE_VIAJE) {
            return [
                'status' => NfcModeScan::STATUS_ABSENT_TRIP,
                'mode' => $modeData,
                'message' => 'El estudiante figura como ausente durante todo este viaje.',
            ];
        }

        $claveEvento = $evento['itinerario_id'] ? 'itinerario:'.$evento['itinerario_id'] : 'modo:'.$evento['mode_id'];
        $dispatchLock = "nfc-event-day:{$claveEvento}:child:{$hijo->id}:group:".($groupId ?: 0).":{$eventDate}";
        if (! $forceResend && ! Cache::add($dispatchLock, true, now()->addMinute())) {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este evento ya está siendo procesado para el estudiante.',
            ];
        }

        // Varios TC pueden escanear alumnos distintos a la vez.
        // El mismo alumno se bloquea en la fila: el segundo escaneo espera y ve que ya se registró.
        $guardado = DB::transaction(function () use ($evento, $hijo, $scanner, $pulsera, $groupId, $eventDate, $forceResend) {
            Hijo::query()->whereKey($hijo->id)->lockForUpdate()->first();

            $history = NfcModeScan::query()
                ->where('hijo_id', $hijo->id)
                ->whereDate('created_at', $eventDate)
                ->when($groupId, fn ($query) => $query->where('grupo_id', $groupId), fn ($query) => $query->whereNull('grupo_id'))
                ->when(
                    $evento['itinerario_id'],
                    fn ($query) => $query->where('grupo_itinerario_id', $evento['itinerario_id']),
                    fn ($query) => $query->where('nfc_mode_id', $evento['mode_id']),
                );

            if ((clone $history)->where('status', NfcModeScan::STATUS_SKIPPED_ACTIVITY)->exists()) {
                return ['stop' => NfcModeScan::STATUS_SKIPPED_ACTIVITY];
            }

            if (! $forceResend && (clone $history)->where(fn ($query) => $query
                ->whereIn('status', [NfcModeScan::STATUS_QUEUED, NfcModeScan::STATUS_RECORDED, 'skipped'])
                ->orWhere('recipients', '>', 0))->exists()) {
                return ['stop' => 'duplicate'];
            }

            return ['scan' => NfcModeScan::create([
                'nfc_mode_id' => $evento['mode_id'],
                'grupo_itinerario_id' => $evento['itinerario_id'],
                'pulsera_nfc_id' => $pulsera?->id,
                'hijo_id' => $hijo->id,
                'grupo_id' => $groupId,
                'visibility' => $evento['visibility'],
                'checkpoint_name' => $evento['name'],
                'scanned_by' => $scanner?->id,
                'status' => NfcModeScan::STATUS_RECORDED,
                'recipients' => 0,
                'detail' => $forceResend
                    ? 'Reenvío manual registrado'
                    : ($pulsera ? 'Escaneo registrado' : 'Envío grupal registrado'),
            ])];
        });

        if (($guardado['stop'] ?? null) === NfcModeScan::STATUS_SKIPPED_ACTIVITY) {
            return [
                'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY,
                'mode' => $modeData,
                'message' => 'El estudiante no participa en esta actividad.',
            ];
        }

        if (($guardado['stop'] ?? null) === 'duplicate') {
            return [
                'status' => 'duplicate',
                'mode' => $modeData,
                'message' => 'Este evento ya fue registrado para el estudiante.',
            ];
        }

        $hijo->loadMissing(['user', 'contactosEmergencia']);
        $scan = $guardado['scan'];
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
        if ($mapUrl === '') {
            $mapUrl = app(GpsService::class)->mapUrl($inscripcion?->grupo);
        }
        $sent = 0;
        $parentPhone = WhatsAppService::formatPhoneE164((string) ($hijo->user?->phone ?? ''));
        $subgrupoId = $inscripcion?->subgrupo_id ? (int) $inscripcion->subgrupo_id : null;
        foreach ($recipients as $phone => $name) {
            try {
                $message = WhatsAppService::armarMensajeSeguimiento(
                    $evento['message'], $name, $hijo->nombres,
                    $inscripcion?->grupo?->nombre ?? '', $inscripcion?->subgrupo?->nombre ?? '', $mapUrl,
                    (bool) ($evento['usar_plantilla'] ?? true),
                    [$hijo->genero],
                );
                // Sin el subgrupo, Monitoreo no ve el aviso: filtra notificaciones por ese id.
                // El teléfono va como clave de la colección: si es solo dígitos, PHP lo guarda como int.
                $esPadre = WhatsAppService::formatPhoneE164((string) $phone) === $parentPhone;
                SendTrazabilidadWhatsAppJob::enqueue(
                    $hijo->id,
                    (int) $hijo->user_id,
                    (string) $phone,
                    $evento['message'],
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

    private function avisoDelSubgrupo(?Inscripcion $inscripcion): ?NfcAvisoSubgrupo
    {
        if (! $inscripcion?->subgrupo_id || ! $inscripcion->grupo_id) {
            return null;
        }

        return NfcAvisoSubgrupo::query()
            ->with('itinerario')
            ->where('subgrupo_id', $inscripcion->subgrupo_id)
            ->where('grupo_id', $inscripcion->grupo_id)
            ->first();
    }
}
