<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Actions\AssignPulseraMaleta;
use App\Actions\AssignSubgrupo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CheckInController extends Controller
{
    public function __construct(
        private AssignSubgrupo $assignSubgrupo,
        private AssignPulseraAlumno $assignPulseraAlumno,
        private AssignPulseraMaleta $assignPulseraMaleta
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
                    'hijo.pulseraNfc:id,hijo_id,nombre,token,estado,tipo',
                    'hijo.pulserasMaleta:id,hijo_id,nombre,token,estado,tipo,equipaje_id',
                    'hijo.pulserasMaleta.equipaje:id,tip_maleta,num_etiqueta,color,marca',
                    'hijo.equipajes' => fn ($query) => $query
                        ->select(['id', 'hijo_id', 'tip_maleta', 'num_etiqueta', 'color', 'marca'])
                        ->orderByDesc('id'),
                    'hijo.equipajes.pulseraNfc:id,equipaje_id',
                    'pulseraNfc:id,participante_id,nombre,token,estado,tipo',
                    'pulserasMaleta:id,participante_id,nombre,token,estado,tipo,equipaje_id',
                ])
                ->orderBy('nombres')
                ->limit(20)
                ->get()
                ->each(function (Participante $participante) {
                    $participante->append('subgrupo_operativo');
                    $participante->hijo?->equipajes?->each->setAppends([]);
                    $participante->hijo?->pulserasMaleta?->each(
                        fn (PulseraNfc $pulsera) => $pulsera->equipaje?->setAppends([])
                    );
                });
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
                ->whereNull('equipaje_id')
                ->orderBy('nombre')
                ->orderBy('id')
                ->get(['id', 'nombre', 'token']);

        $pulserasMaletaDisponibles = $search === ''
            ? collect()
            : PulseraNfc::query()
                ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
                ->whereNull('hijo_id')
                ->whereNull('participante_id')
                ->whereNull('equipaje_id')
                ->orderBy('nombre')
                ->orderBy('id')
                ->get(['id', 'nombre', 'token', 'tipo']);

        return Inertia::render('CheckIn/Index', [
            'filters' => ['search' => $search],
            'participantes' => $participantes,
            'subgrupos' => $subgrupos,
            'pulserasDisponibles' => $pulserasDisponibles,
            'pulserasMaletaDisponibles' => $pulserasMaletaDisponibles,
        ]);
    }

    public function update(Request $request, Participante $participante)
    {
        $validated = $request->validate([
            'subgrupo_id' => ['required', 'integer', 'exists:subgrupos,id'],
            'pulsera_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
            'pulsera_maleta_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
            'equipaje_id' => ['nullable', 'integer', 'exists:equipajes,id'],
        ]);

        if (! empty($validated['pulsera_id'])
            && ! empty($validated['pulsera_maleta_id'])
            && (int) $validated['pulsera_id'] === (int) $validated['pulsera_maleta_id']) {
            throw ValidationException::withMessages([
                'pulsera_maleta_id' => 'Usa una etiqueta distinta para la maleta.',
            ]);
        }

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

            if (! empty($validated['pulsera_maleta_id'])) {
                $this->assignPulseraMaleta->toOperationalParticipant(
                    $participante,
                    (int) $validated['pulsera_maleta_id'],
                    isset($validated['equipaje_id']) ? (int) $validated['equipaje_id'] : null
                );
            }
        });

        return back()->with('success', 'Asignación guardada correctamente.');
    }
}
