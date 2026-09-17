<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Actions\AssignSubgrupo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CheckInController extends Controller
{
    public function __construct(
        private AssignSubgrupo $assignSubgrupo,
        private AssignPulseraAlumno $assignPulseraAlumno
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search'));
        $participantes = collect();

        if ($search !== '') {
            $participantes = Participante::query()
                ->where(function ($query) use ($search) {
                    $query->where('doc_numero', 'like', "%{$search}%")
                        ->orWhere('nombres', 'like', "%{$search}%");
                })
                ->where('estado', '!=', Participante::ESTADO_CANCELADO)
                ->with([
                    'grupo:id,nombre,fecha_inicio,fecha_fin',
                    'subgrupo:id,nombre',
                    'inscripcion:id,hijo_id,grupo_id,subgrupo_id',
                    'inscripcion.subgrupo:id,nombre',
                    'hijo:id,nombres',
                    'hijo.pulseraNfc:id,hijo_id,nombre,token,estado',
                    'pulseraNfc:id,participante_id,nombre,token,estado',
                ])
                ->orderBy('nombres')
                ->limit(20)
                ->get()
                ->each->append('subgrupo_operativo');
        }

        $grupoIds = $participantes->pluck('grupo_id')->unique()->values();
        $subgrupos = Subgrupo::query()
            ->whereIn('grupo_id', $grupoIds)
            ->activos()
            ->orderBy('nombre')
            ->get(['id', 'grupo_id', 'nombre', 'capacidad_maxima']);

        $pulserasDisponibles = $search === ''
            ? collect()
            : PulseraNfc::query()
                ->where('tipo', PulseraNfc::TIPO_ALUMNO)
                ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
                ->whereNull('hijo_id')
                ->whereNull('participante_id')
                ->orderBy('nombre')
                ->orderBy('id')
                ->get(['id', 'nombre', 'token']);

        return Inertia::render('CheckIn/Index', [
            'filters' => ['search' => $search],
            'participantes' => $participantes,
            'subgrupos' => $subgrupos,
            'pulserasDisponibles' => $pulserasDisponibles,
        ]);
    }

    public function update(Request $request, Participante $participante)
    {
        $validated = $request->validate([
            'subgrupo_id' => ['required', 'integer', 'exists:subgrupos,id'],
            'pulsera_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
        ]);

        DB::transaction(function () use ($participante, $validated) {
            $participante = $this->assignSubgrupo->operationalParticipant(
                $participante->id,
                (int) $validated['subgrupo_id']
            );

            if (! empty($validated['pulsera_id'])) {
                $this->assignPulseraAlumno->toOperationalParticipant(
                    $participante,
                    (int) $validated['pulsera_id']
                );
            }
        });

        return back()->with('success', 'Asignación guardada correctamente.');
    }
}
