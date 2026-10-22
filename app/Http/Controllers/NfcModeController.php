<?php

namespace App\Http\Controllers;

use App\Models\NfcMode;
use App\Models\NfcModeScan;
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
            ->withCount('scans')
            ->orderByDesc('is_active')
            ->latest('updated_at')
            ->get()
            ->map(fn (NfcMode $mode) => [
                'id' => $mode->id,
                'name' => $mode->name,
                'type' => $mode->type,
                'message' => $mode->message,
                'color' => $mode->color,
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

        return Inertia::render('NfcModes/GestionModos', [
            'modes' => $modes,
            'recentScans' => $recentScans,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateMode($request);
        $validated['created_by'] = $request->user()->id;
        $validated['is_active'] = false;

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
                'not_regex:/\{mapa\}/i',
            ],
            'color' => ['required', Rule::in(NfcMode::COLORS)],
        ], [
            'message.not_regex' => 'Los modos automáticos no admiten {mapa}; usa el envío manual para incluir ubicación.',
        ]);
    }
}
