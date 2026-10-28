<?php

namespace App\Http\Controllers;

use App\Models\AvisoProgramado;
use App\Models\Grupo;
use App\Models\Subgrupo;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AvisoProgramadoController extends Controller
{
    public function index(Request $request)
    {
        $this->autorizar($request);
        $user = $request->user();

        $grupos = Grupo::query()
            ->with(['subgrupos:id,grupo_id,tc_id,nombre'])
            ->when($user->isTc(), fn ($query) => $query->whereHas('subgrupos', fn ($subgrupos) => $subgrupos->where('tc_id', $user->id)))
            ->orderByDesc('fecha_inicio')
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'fecha_inicio', 'fecha_fin'])
            ->map(fn (Grupo $grupo) => [
                'id' => $grupo->id,
                'nombre' => $grupo->nombre,
                'subgrupos' => $grupo->subgrupos
                    ->when($user->isTc(), fn ($subgrupos) => $subgrupos->where('tc_id', $user->id))
                    ->map(fn (Subgrupo $subgrupo) => ['id' => $subgrupo->id, 'nombre' => $subgrupo->nombre])
                    ->values(),
            ]);

        $avisos = AvisoProgramado::query()
            ->with(['grupo:id,nombre', 'subgrupo:id,nombre', 'creator:id,name'])
            ->when($user->isTc(), fn ($query) => $query->whereHas('subgrupo', fn ($subgrupos) => $subgrupos->where('tc_id', $user->id)))
            ->latest('programado_para')
            ->limit(100)
            ->get()
            ->map(fn (AvisoProgramado $aviso) => [
                'id' => $aviso->id,
                'grupo' => $aviso->grupo?->nombre,
                'subgrupo' => $aviso->subgrupo?->nombre,
                'mensaje' => $aviso->mensaje,
                'programado_para' => $aviso->programado_para?->toIso8601String(),
                'estado' => $aviso->estado,
                'destinatarios_count' => $aviso->destinatarios_count,
                'creator' => $aviso->creator?->name,
                'puede_cancelar' => $aviso->estado === AvisoProgramado::ESTADO_PROGRAMADO,
            ]);

        return Inertia::render('AvisosProgramados/Index', [
            'grupos' => $grupos,
            'avisos' => $avisos,
            'soloSubgrupo' => $user->isTc(),
        ]);
    }

    public function store(Request $request)
    {
        $this->autorizar($request);
        $validated = $request->validate([
            'grupo_id' => ['required', 'integer', 'exists:grupos,id'],
            'subgrupo_id' => ['nullable', 'integer', 'exists:subgrupos,id'],
            'mensaje' => ['required', 'string', 'max:'.WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO],
            'url_mapa' => ['nullable', 'url', 'max:500'],
            'minutos' => ['required', 'integer', 'min:1', 'max:43200'],
        ]);

        $subgrupo = null;
        if ($validated['subgrupo_id'] ?? null) {
            $subgrupo = Subgrupo::query()->where('grupo_id', $validated['grupo_id'])->findOrFail($validated['subgrupo_id']);
        }
        if ($request->user()->isTc() && ! $subgrupo) {
            throw ValidationException::withMessages([
                'subgrupo_id' => 'Como TC, selecciona uno de tus subgrupos.',
            ]);
        }
        $this->autorizarDestino($request, $subgrupo);

        AvisoProgramado::create([
            'grupo_id' => $validated['grupo_id'],
            'subgrupo_id' => $subgrupo?->id,
            'created_by' => $request->user()->id,
            'mensaje' => trim($validated['mensaje']),
            'url_mapa' => $validated['url_mapa'] ?? null,
            'programado_para' => now()->addMinutes((int) $validated['minutos']),
        ]);

        return back()->with('success', 'Aviso programado correctamente.');
    }

    public function cancel(Request $request, AvisoProgramado $avisoProgramado)
    {
        $this->autorizar($request);
        $this->autorizarDestino($request, $avisoProgramado->subgrupo);
        abort_unless($avisoProgramado->estado === AvisoProgramado::ESTADO_PROGRAMADO, 422, 'Este aviso ya no se puede cancelar.');

        $avisoProgramado->update([
            'estado' => AvisoProgramado::ESTADO_CANCELADO,
            'cancelado_at' => now(),
        ]);

        return back()->with('success', 'Aviso programado cancelado.');
    }

    private function autorizar(Request $request): void
    {
        abort_unless($request->user()?->isAdmin() || $request->user()?->isTc(), 403);
    }

    private function autorizarDestino(Request $request, ?Subgrupo $subgrupo): void
    {
        if ($request->user()->isAdmin()) {
            return;
        }

        // Un TC puede programar únicamente para uno de sus subgrupos; así no alcanza a otros TC.
        abort_unless($subgrupo && (int) $subgrupo->tc_id === (int) $request->user()->id, 403);
    }
}
