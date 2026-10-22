<?php

namespace App\Http\Controllers;

use App\Actions\AssignSubgrupo;
use App\Models\Grupo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class ParticipanteController extends Controller
{
    public function index(Request $request, Grupo $grupo)
    {
        $grupo->load('paquete:id,nombre,destino');

        $query = Participante::where('grupo_id', $grupo->id);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('nombres', 'like', "%{$search}%")
                    ->orWhere('doc_numero', 'like', "%{$search}%")
                    ->orWhere('grado', 'like', "%{$search}%")
                    ->orWhere('seccion', 'like', "%{$search}%")
                    ->orWhere('genero', 'like', "%{$search}%")
                    ->orWhere('pasaporte', 'like', "%{$search}%");
            });
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->estado);
        }

        $stats = [
            'total' => Participante::where('grupo_id', $grupo->id)->count(),
            'pendientes' => Participante::where('grupo_id', $grupo->id)->pendientes()->count(),
            'vinculados' => Participante::where('grupo_id', $grupo->id)->vinculados()->count(),
            'cancelados' => Participante::where('grupo_id', $grupo->id)->where('estado', Participante::ESTADO_CANCELADO)->count(),
        ];

        $participantes = $query->orderBy('nombres')->paginate(15)->withQueryString();

        return Inertia::render('Grupos/Participantes/Index', [
            'grupo' => $grupo,
            'participantes' => $participantes,
            'stats' => $stats,
            'filters' => $request->only(['search', 'estado']),
            'estadoOptions' => [
                ['value' => Participante::ESTADO_PENDIENTE, 'label' => 'Pendiente'],
                ['value' => Participante::ESTADO_VINCULADO, 'label' => 'Vinculado'],
                ['value' => Participante::ESTADO_CANCELADO, 'label' => 'Cancelado'],
            ],
        ]);
    }

    public function store(Request $request, Grupo $grupo)
    {
        $validated = $this->validateParticipante($request, $grupo);

        Participante::create([
            ...$validated,
            'grupo_id' => $grupo->id,
            'paquete_id' => $grupo->paquete_id,
            'estado' => Participante::ESTADO_PENDIENTE,
        ]);

        return back()->with('success', 'Participante pre-inscrito registrado correctamente.');
    }

    public function update(Request $request, Grupo $grupo, Participante $participante)
    {
        $this->ensureParticipanteBelongsToGrupo($grupo, $participante);

        if ($participante->estado === Participante::ESTADO_VINCULADO) {
            return back()->withErrors([
                'estado' => 'No se puede editar un participante ya vinculado por un padre.',
            ]);
        }

        $validated = $this->validateParticipante($request, $grupo, $participante);

        $participante->update($validated);

        return back()->with('success', 'Participante actualizado correctamente.');
    }

    public function destroy(Grupo $grupo, Participante $participante)
    {
        $this->ensureParticipanteBelongsToGrupo($grupo, $participante);

        if ($participante->estado === Participante::ESTADO_VINCULADO) {
            return back()->withErrors([
                'estado' => 'No se puede eliminar un participante ya vinculado.',
            ]);
        }

        $participante->delete();

        return back()->with('success', 'Participante eliminado correctamente.');
    }

    public function autoAsignarPulseras(Grupo $grupo)
    {
        $resultado = DB::transaction(function () use ($grupo) {
            $participantes = Participante::query()
                ->where('grupo_id', $grupo->id)
                ->whereDoesntHave('pulseraNfc')
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id']);

            $cantidadNecesaria = $participantes->count();

            if ($cantidadNecesaria === 0) {
                return ['error' => 'Todos los participantes del grupo ya tienen una pulsera NFC asignada.'];
            }

            $pulseras = PulseraNfc::query()
                ->where('tipo', PulseraNfc::TIPO_ALUMNO)
                ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
                ->whereNull('participante_id')
                ->whereNull('hijo_id')
                ->orderBy('id')
                ->lockForUpdate()
                ->limit($cantidadNecesaria)
                ->get();

            if ($pulseras->count() < $cantidadNecesaria) {
                return [
                    'error' => "Se necesitan {$cantidadNecesaria} pulseras NFC disponibles, pero solo hay {$pulseras->count()}. Registre más fichas NFC primero.",
                ];
            }

            foreach ($participantes as $indice => $participante) {
                $pulseras[$indice]->update([
                    'participante_id' => $participante->id,
                    'estado' => PulseraNfc::ESTADO_ASIGNADA,
                ]);
            }

            return ['asignadas' => $cantidadNecesaria];
        });

        if (isset($resultado['error'])) {
            return back()->with('error', $resultado['error']);
        }

        $mensaje = $resultado['asignadas'] === 1
            ? 'Se vinculó 1 pulsera NFC correctamente.'
            : "Se vincularon {$resultado['asignadas']} pulseras NFC correctamente.";

        return back()->with('success', $mensaje);
    }

    public function destroyAll(Grupo $grupo)
    {
        $resultado = DB::transaction(function () use ($grupo) {
            $participantes = Participante::query()
                ->where('grupo_id', $grupo->id)
                ->lockForUpdate()
                ->get();

            if ($participantes->isEmpty()) {
                return ['error' => 'El grupo no tiene participantes para eliminar.'];
            }

            if ($participantes->contains('estado', Participante::ESTADO_VINCULADO)) {
                return [
                    'error' => 'No se pueden eliminar todos los participantes porque algunos ya fueron vinculados por un padre.',
                ];
            }

            $cantidad = $participantes->count();

            // Eliminar cada modelo ejecuta el evento que libera sus pulseras NFC.
            $participantes->each->delete();

            return ['eliminados' => $cantidad];
        });

        if (isset($resultado['error'])) {
            return back()->with('error', $resultado['error']);
        }

        $mensaje = $resultado['eliminados'] === 1
            ? 'Se eliminó 1 participante correctamente.'
            : "Se eliminaron {$resultado['eliminados']} participantes correctamente.";

        return back()->with('success', $mensaje);
    }

    public function updateSubgrupo(
        Request $request,
        Participante $participante,
        AssignSubgrupo $assignSubgrupo
    ) {
        $validated = $request->validate([
            'subgrupo_id' => ['nullable', 'integer', 'exists:subgrupos,id'],
        ]);

        $assignSubgrupo->toParticipant(
            $participante->id,
            isset($validated['subgrupo_id']) ? (int) $validated['subgrupo_id'] : null
        );

        return back()->with('success', 'Asignación operativa actualizada correctamente.');
    }

    private function validateParticipante(Request $request, Grupo $grupo, ?Participante $participante = null): array
    {
        $validated = $request->validate([
            'doc_tipo' => ['required', 'string', Rule::in(['DNI', 'carnet_extranjeria', 'pasaporte'])],
            'doc_numero' => [
                'required',
                'string',
                'max:20',
                Rule::unique('participantes', 'doc_numero')
                    ->where('grupo_id', $grupo->id)
                    ->ignore($participante?->id),
            ],
            'nombres' => 'required|string|max:255',
            'fecha_nacimiento' => 'nullable|date|before:today',
            'grado' => 'nullable|string|max:50',
            'seccion' => 'nullable|string|max:20',
            'genero' => ['nullable', 'string', Rule::in([
                Participante::GENERO_MASCULINO,
                Participante::GENERO_FEMENINO,
                Participante::GENERO_OTRO,
            ])],
            'pasaporte' => 'nullable|string|max:30',
        ], [
            'doc_numero.unique' => 'Este documento ya está en la lista de pre-inscritos del grupo.',
        ]);

        return $validated;
    }

    private function ensureParticipanteBelongsToGrupo(Grupo $grupo, Participante $participante): void
    {
        if ($participante->grupo_id !== $grupo->id) {
            abort(404);
        }
    }
}
