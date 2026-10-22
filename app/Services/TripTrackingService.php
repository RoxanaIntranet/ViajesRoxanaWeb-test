<?php

namespace App\Services;

use App\Models\{Hijo, Inscripcion, NfcMode, NfcModeScan};
use Illuminate\Support\Collection;

class TripTrackingService
{
    public function enrollment(Hijo $hijo, ?int $groupId = null): ?Inscripcion
    {
        if ($groupId) {
            return $hijo->inscripciones()->with('grupo')->where('grupo_id', $groupId)->first();
        }
        return $hijo->inscripciones()->with('grupo')->whereHas('grupo', fn ($q) => $q
            ->whereDate('fecha_inicio', '<=', today())->whereDate('fecha_fin', '>=', today()))->latest('id')->first()
            ?? $hijo->inscripciones()->with('grupo')->latest('id')->first();
    }

    public function checkpoints(Hijo $hijo, int $groupId, string $visibility): Collection
    {
        $enrollment = $this->enrollment($hijo, $groupId);
        if ($enrollment?->trip_attendance_status === Inscripcion::NO_ASISTE_VIAJE) {
            return collect();
        }

        $history = NfcModeScan::where('hijo_id', $hijo->id)->where('grupo_id', $groupId)->get();
        $excludedModeIds = $history
            ->where('status', NfcModeScan::STATUS_SKIPPED_ACTIVITY)
            ->pluck('nfc_mode_id');

        $scans = NfcModeScan::where('hijo_id', $hijo->id)->where('grupo_id', $groupId)
            ->where('visibility', $visibility)
            ->whereIn('status', [NfcModeScan::STATUS_QUEUED, NfcModeScan::STATUS_RECORDED, 'skipped'])
            ->with(['scanner:id,name', 'mode:id,sort_order'])
            ->where('created_at', '<=', now())->orderBy('created_at')->orderBy('id')->get();
        $recorded = $scans->map(fn ($scan) => [
                'id' => 'scan-'.$scan->id, 'description' => $scan->checkpoint_name,
                'status' => 'completed', 'mode_id' => $scan->nfc_mode_id,
                'timestamp' => $scan->created_at->toISOString(), 'verified_by' => $scan->scanner?->name,
                'sort_order' => $scan->mode?->sort_order ?? PHP_INT_MAX,
            ]);
        // Visibility publishes the planned checkpoint; activation only controls scanning.
        $pending = NfcMode::where('visibility', $visibility)
            ->whereNotIn('id', $scans->pluck('nfc_mode_id')->merge($excludedModeIds)->unique())
            ->orderBy('sort_order')->orderBy('id')->get()
            ->map(fn ($mode) => [
                'id' => 'mode-'.$mode->id, 'description' => $mode->name,
                'status' => 'pending', 'mode_id' => $mode->id,
                'timestamp' => null, 'verified_by' => null,
                'sort_order' => $mode->sort_order,
            ]);

        return $recorded->concat($pending)
            ->sortBy(fn ($checkpoint) => sprintf('%010d-%s', $checkpoint['sort_order'], $checkpoint['timestamp'] ?? '9999'))
            ->map(fn ($checkpoint) => collect($checkpoint)->except('sort_order')->all())
            ->values();
    }
}
