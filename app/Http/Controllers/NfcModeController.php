<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\NfcMode;
use App\Models\NfcModeScan;
use App\Services\NfcAutomaticModeService;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class NfcModeController extends Controller
{
    public function index()
    {
        $modes = NfcMode::query()
            ->with('creator:id,name')
            ->withCount(['scans' => fn ($query) => $query->whereIn('status', [
                NfcModeScan::STATUS_QUEUED,
                NfcModeScan::STATUS_RECORDED,
                'skipped',
            ])])
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (NfcMode $mode) => [
                'id' => $mode->id,
                'name' => $mode->name,
                'type' => $mode->type,
                'message' => $mode->message,
                'color' => $mode->color,
                'visibility' => $mode->visibility,
                'sort_order' => $mode->sort_order,
                'is_active' => $mode->is_active,
                'activated_at' => $mode->activated_at?->toIso8601String(),
                'creator' => $mode->creator?->name,
                'scans_count' => $mode->scans_count,
            ]);

        $recentScans = NfcModeScan::query()
            ->with(['mode:id,name,color', 'hijo:id,nombres', 'scanner:id,name'])
            ->latest()
            ->limit(12)
            ->get()
            ->map(fn (NfcModeScan $scan) => [
                'id' => $scan->id,
                'mode' => $scan->mode?->name,
                'color' => $scan->mode?->color,
                'student' => $scan->hijo?->nombres,
                'scanner' => $scan->scanner?->name,
                'status' => $scan->status,
                'detail' => $scan->detail,
                'created_at' => $scan->created_at?->toIso8601String(),
            ]);

        $groups = Grupo::query()
            ->with([
                'paquete:id,nombre,destino',
                'inscripciones' => fn ($query) => $query
                    ->with(['hijo:id,nombres', 'subgrupo:id,nombre'])
                    ->whereNotNull('hijo_id')
                    ->orderBy('id'),
            ])
            ->where('activo', true)
            ->orderBy('fecha_inicio')
            ->orderBy('nombre')
            ->get();

        $groupIds = $groups->modelKeys();
        $statuses = NfcModeScan::query()
            ->whereIn('grupo_id', $groupIds)
            ->whereIn('status', [
                NfcModeScan::STATUS_QUEUED,
                NfcModeScan::STATUS_RECORDED,
                NfcModeScan::STATUS_SKIPPED_ACTIVITY,
                NfcModeScan::STATUS_ABSENT_TRIP,
                'skipped',
            ])
            ->latest('id')
            ->get(['id', 'nfc_mode_id', 'hijo_id', 'grupo_id', 'status'])
            ->groupBy(fn (NfcModeScan $scan) => "{$scan->grupo_id}:{$scan->hijo_id}");

        $groupOptions = $groups->map(fn (Grupo $group) => [
            'id' => $group->id,
            'name' => $group->nombre,
            'trip' => $group->paquete?->destino ?: $group->paquete?->nombre,
            'dates' => [
                'start' => $group->fecha_inicio?->format('Y-m-d'),
                'end' => $group->fecha_fin?->format('Y-m-d'),
            ],
            'students' => $group->inscripciones
                ->unique('hijo_id')
                ->map(function (Inscripcion $enrollment) use ($statuses) {
                    $modeStatuses = $statuses
                        ->get("{$enrollment->grupo_id}:{$enrollment->hijo_id}", collect())
                        ->unique('nfc_mode_id')
                        ->mapWithKeys(fn (NfcModeScan $scan) => [(string) $scan->nfc_mode_id => $scan->status]);

                    return [
                        'hijo_id' => $enrollment->hijo_id,
                        'name' => $enrollment->hijo?->nombres,
                        'subgroup' => $enrollment->subgrupo?->nombre,
                        'attendance_status' => $enrollment->trip_attendance_status ?: Inscripcion::ASISTE_VIAJE,
                        'mode_statuses' => $modeStatuses,
                    ];
                })
                ->values(),
        ])->values();

        return Inertia::render('NfcModes/GestionModos', [
            'modes' => $modes,
            'recentScans' => $recentScans,
            'groups' => $groupOptions,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateMode($request);
        $validated['created_by'] = $request->user()->id;
        $validated['is_active'] = false;
        $validated['sort_order'] = ((int) NfcMode::query()->max('sort_order')) + 1;

        NfcMode::create($validated);

        return back()->with('success', 'Modo NFC creado correctamente.');
    }

    public function update(Request $request, NfcMode $nfcMode)
    {
        $nfcMode->update($this->validateMode($request));

        return back()->with('success', 'Modo NFC actualizado.');
    }

    public function activate(NfcMode $nfcMode)
    {
        DB::transaction(function () use ($nfcMode) {
            NfcMode::query()->where('is_active', true)->lockForUpdate()->update([
                'is_active' => false,
                'activated_at' => null,
            ]);

            $nfcMode->update([
                'is_active' => true,
                'activated_at' => now(),
            ]);
        });

        return back()->with('success', "Modo {$nfcMode->name} activado para todos los administradores.");
    }

    public function deactivate(NfcMode $nfcMode)
    {
        $nfcMode->update(['is_active' => false, 'activated_at' => null]);

        return back()->with('success', 'Modo automático desactivado. Los escaneos vuelven a funcionar normalmente.');
    }

    public function sendGroup(Request $request, NfcMode $nfcMode, NfcAutomaticModeService $automaticMode)
    {
        $validated = $request->validate([
            'group_id' => ['required', 'integer', 'exists:grupos,id'],
            'students' => ['required', 'array', 'min:1'],
            'students.*.hijo_id' => ['required', 'integer', 'distinct', 'exists:hijos,id'],
            'students.*.status' => ['required', Rule::in(['participating', NfcModeScan::STATUS_SKIPPED_ACTIVITY, NfcModeScan::STATUS_ABSENT_TRIP])],
        ]);

        $group = Grupo::query()->with('paquete')->findOrFail($validated['group_id']);
        $enrollments = Inscripcion::query()
            ->with(['hijo.user', 'hijo.contactosEmergencia', 'grupo'])
            ->where('grupo_id', $group->id)
            ->whereIn('hijo_id', collect($validated['students'])->pluck('hijo_id'))
            ->get()
            ->keyBy('hijo_id');

        if ($enrollments->count() !== count($validated['students'])) {
            return back()->withErrors(['students' => 'Uno de los estudiantes no pertenece a este grupo.']);
        }

        $toSend = collect();
        $excluded = 0;
        $absent = 0;
        $alreadyAbsent = 0;

        DB::transaction(function () use ($request, $validated, $nfcMode, $group, $enrollments, &$toSend, &$excluded, &$absent, &$alreadyAbsent) {
            foreach ($validated['students'] as $item) {
                /** @var Inscripcion $enrollment */
                $enrollment = $enrollments->get((int) $item['hijo_id']);
                $status = $item['status'];

                if ($enrollment->trip_attendance_status === Inscripcion::NO_ASISTE_VIAJE) {
                    $alreadyAbsent++;
                    continue;
                }

                if ($status === NfcModeScan::STATUS_ABSENT_TRIP) {
                    $enrollment->update([
                        'trip_attendance_status' => Inscripcion::NO_ASISTE_VIAJE,
                        'trip_absent_at' => now(),
                    ]);
                    NfcModeScan::query()->firstOrCreate([
                        'nfc_mode_id' => $nfcMode->id,
                        'hijo_id' => $enrollment->hijo_id,
                        'grupo_id' => $group->id,
                        'status' => NfcModeScan::STATUS_ABSENT_TRIP,
                    ], [
                        'pulsera_nfc_id' => null,
                        'visibility' => 'internal',
                        'checkpoint_name' => $nfcMode->name,
                        'scanned_by' => $request->user()->id,
                        'recipients' => 0,
                        'detail' => 'No asistió al viaje',
                    ]);
                    $absent++;
                    continue;
                }

                $skipQuery = NfcModeScan::query()
                    ->where('nfc_mode_id', $nfcMode->id)
                    ->where('hijo_id', $enrollment->hijo_id)
                    ->where('grupo_id', $group->id)
                    ->where('status', NfcModeScan::STATUS_SKIPPED_ACTIVITY);

                if ($status === NfcModeScan::STATUS_SKIPPED_ACTIVITY) {
                    $alreadySent = NfcModeScan::query()
                        ->where('nfc_mode_id', $nfcMode->id)
                        ->where('hijo_id', $enrollment->hijo_id)
                        ->where('grupo_id', $group->id)
                        ->whereIn('status', [NfcModeScan::STATUS_QUEUED, NfcModeScan::STATUS_RECORDED, 'skipped'])
                        ->exists();

                    if (! $alreadySent) {
                        NfcModeScan::query()->firstOrCreate([
                            'nfc_mode_id' => $nfcMode->id,
                            'hijo_id' => $enrollment->hijo_id,
                            'grupo_id' => $group->id,
                            'status' => NfcModeScan::STATUS_SKIPPED_ACTIVITY,
                        ], [
                            'pulsera_nfc_id' => null,
                            'visibility' => 'internal',
                            'checkpoint_name' => $nfcMode->name,
                            'scanned_by' => $request->user()->id,
                            'recipients' => 0,
                            'detail' => 'No participa en esta actividad',
                        ]);
                    }
                    $excluded++;
                    continue;
                }

                $skipQuery->delete();
                $toSend->push($enrollment);
            }
        });

        $sent = 0;
        $duplicates = 0;
        foreach ($toSend as $enrollment) {
            $result = $automaticMode->dispatchToChild($nfcMode, $enrollment->hijo, $request->user(), null, $enrollment);
            in_array($result['status'], ['duplicate', NfcModeScan::STATUS_ABSENT_TRIP, NfcModeScan::STATUS_SKIPPED_ACTIVITY], true)
                ? $duplicates++
                : $sent++;
        }

        $message = "Evento enviado a {$sent} estudiante(s).";
        if ($excluded) $message .= " {$excluded} no participa(n) en esta actividad.";
        if ($absent) $message .= " {$absent} quedó/quedaron bloqueado(s) para todo el viaje.";
        if ($alreadyAbsent) $message .= " {$alreadyAbsent} ya estaba(n) bloqueado(s) por ausencia.";
        if ($duplicates) $message .= " {$duplicates} ya tenía(n) este evento registrado.";

        return back()->with('success', $message);
    }

    public function reorder(Request $request)
    {
        $validated = $request->validate([
            'mode_ids' => ['required', 'array'],
            'mode_ids.*' => ['required', 'integer', 'distinct', 'exists:nfc_modes,id'],
        ]);

        DB::transaction(function () use ($validated) {
            foreach ($validated['mode_ids'] as $index => $id) {
                NfcMode::query()->whereKey($id)->update(['sort_order' => $index + 1]);
            }
        });

        return back()->with('success', 'Orden de eventos actualizado.');
    }

    public function destroy(NfcMode $nfcMode)
    {
        abort_if($nfcMode->is_active, 422, 'Desactiva el modo antes de eliminarlo.');
        $nfcMode->delete();

        return back()->with('success', 'Modo NFC eliminado.');
    }

    private function validateMode(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'type' => ['required', Rule::in(NfcMode::TYPES)],
            'message' => [
                'required',
                'string',
                'max:'.WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO,
            ],
            'color' => ['required', Rule::in(NfcMode::COLORS)],
            'visibility' => ['required', Rule::in(['child', 'luggage', 'internal'])],
        ]);
    }
}
