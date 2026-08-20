<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Paquete;
use App\Models\Subgrupo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class InscripcionController extends Controller
{
    public function index(Request $request)
    {
        $query = Inscripcion::with([
            'hijo',
            'paquete',
            'grupo.subgrupos' => fn ($query) => $query
                ->withCount('inscripciones')
                ->orderBy('nombre'),
            'subgrupo',
            'user',
        ]);

        if (! Auth::user()->is_admin) {
            $query->where('usuario_id', Auth::id());
        }

        if ($request->filled('paquete_id')) {
            $query->where('paquete_id', $request->paquete_id);
        }

        if ($request->filled('grupo_id')) {
            $query->where('grupo_id', $request->grupo_id);
        }

        if ($request->filled('subgrupo_id')) {
            $query->where('subgrupo_id', $request->subgrupo_id);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($query) use ($search) {
                $query->whereHas('hijo', function ($hijoQuery) use ($search) {
                    $hijoQuery->where('nombres', 'like', "%{$search}%")
                        ->orWhere('doc_numero', 'like', "%{$search}%");
                })
                    ->orWhereHas('paquete', function ($paqueteQuery) use ($search) {
                        $paqueteQuery->where('nombre', 'like', "%{$search}%")
                            ->orWhere('destino', 'like', "%{$search}%");
                    })
                    ->orWhereHas('grupo', fn ($grupoQuery) => $grupoQuery->where('nombre', 'like', "%{$search}%"))
                    ->orWhereHas('subgrupo', fn ($subgrupoQuery) => $subgrupoQuery->where('nombre', 'like', "%{$search}%"));
            });
        }

        $paquetes = Paquete::orderBy('nombre')->get(['id', 'nombre']);
        $grupos = $request->filled('paquete_id')
            ? Grupo::where('paquete_id', $request->paquete_id)
                ->orderBy('nombre')
                ->get(['id', 'nombre', 'paquete_id'])
            : collect();
        $subgrupos = $request->filled('grupo_id')
            ? Subgrupo::where('grupo_id', $request->grupo_id)
                ->orderBy('nombre')
                ->get(['id', 'nombre', 'grupo_id', 'activo'])
            : collect();

        return Inertia::render('Inscripciones/Index', [
            'inscripciones' => $query->latest()->paginate(10)->withQueryString(),
            'filters' => $request->only(['search', 'paquete_id', 'grupo_id', 'subgrupo_id']),
            'filterOptions' => compact('paquetes', 'grupos', 'subgrupos'),
        ]);
    }

    public function create()
    {
        return Inertia::render('Inscripciones/Create', [
            'paquetes' => Paquete::where('activo', true)->get(),
            'grupos' => Grupo::where('activo', true)->with('paquete')->get(),
            'hijos' => $this->getHijosForForm(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'hijo_id' => 'required|exists:hijos,id',
            'paquete_id' => 'required|exists:paquetes,id',
            'grupo_id' => 'required|exists:grupos,id',
            'usuario_id' => 'required|exists:users,id',
        ]);

        $grupo = $this->validateGrupo($validated['grupo_id'], $validated['paquete_id']);
        $hijo = Hijo::findOrFail($validated['hijo_id']);
        $validated['usuario_id'] = $hijo->user_id;

        if (! Auth::user()->is_admin) {
            abort_unless((int) $hijo->user_id === (int) Auth::id(), 403, 'No tienes permisos para inscribir este hijo.');
        }

        if ($this->inscripcionDuplicada($validated['hijo_id'], $validated['paquete_id'])) {
            return back()->withErrors(['hijo_id' => 'Este hijo ya se encuentra inscrito en el paquete seleccionado.']);
        }

        if ($this->grupoSinCapacidad($grupo)) {
            return back()->withErrors(['grupo_id' => 'El grupo ya no tiene cupos disponibles.']);
        }

        // La inscripción pertenece al grupo; la asignación de subgrupo ocurre después.
        Inscripcion::create([...$validated, 'subgrupo_id' => null]);

        return Redirect::route('inscripciones.index')
            ->with('success', 'Inscripción creada exitosamente.');
    }

    public function show(Inscripcion $inscripcion)
    {
        $this->authorizeInscripcion($inscripcion);

        return Inertia::render('Inscripciones/Show', [
            'inscripcion' => $inscripcion->load(['hijo', 'paquete', 'grupo', 'subgrupo', 'user']),
        ]);
    }

    public function edit(Inscripcion $inscripcion)
    {
        $this->authorizeInscripcion($inscripcion);

        return Inertia::render('Inscripciones/Edit', [
            'inscripcion' => $inscripcion->load(['hijo', 'paquete', 'grupo', 'subgrupo', 'user']),
            'paquetes' => Paquete::where('activo', true)->get(),
            'grupos' => Grupo::where('activo', true)->with('paquete')->get(),
            'hijos' => $this->getHijosForForm(),
        ]);
    }

    public function update(Request $request, Inscripcion $inscripcion)
    {
        $this->authorizeInscripcion($inscripcion);

        $validated = $request->validate([
            'hijo_id' => 'required|exists:hijos,id',
            'paquete_id' => 'required|exists:paquetes,id',
            'grupo_id' => 'required|exists:grupos,id',
            'usuario_id' => 'required|exists:users,id',
        ]);

        $grupo = $this->validateGrupo($validated['grupo_id'], $validated['paquete_id']);
        $hijo = Hijo::findOrFail($validated['hijo_id']);
        $validated['usuario_id'] = $hijo->user_id;

        if (! Auth::user()->is_admin) {
            abort_unless((int) $hijo->user_id === (int) Auth::id(), 403, 'No tienes permisos para inscribir este hijo.');
        }

        if ($this->inscripcionDuplicada($validated['hijo_id'], $validated['paquete_id'], $inscripcion->id)) {
            return back()->withErrors(['hijo_id' => 'Este hijo ya se encuentra inscrito en el paquete seleccionado.']);
        }

        if ($this->grupoSinCapacidad($grupo, $inscripcion->id)) {
            return back()->withErrors(['grupo_id' => 'El grupo ya no tiene cupos disponibles.']);
        }

        if ((int) $inscripcion->grupo_id !== (int) $grupo->id) {
            // Una asignación anterior no puede trasladarse a un grupo diferente.
            $validated['subgrupo_id'] = null;
        }

        $inscripcion->update($validated);

        return Redirect::route('inscripciones.index')
            ->with('success', 'Inscripción actualizada exitosamente.');
    }

    /**
     * Asigna, reasigna o retira el subgrupo sin modificar la inscripción al viaje.
     */
    public function updateSubgrupo(Request $request, Inscripcion $inscripcion)
    {
        abort_unless(Auth::user()->is_admin, 403);

        $validated = $request->validate([
            'subgrupo_id' => 'nullable|exists:subgrupos,id',
        ]);

        if (empty($validated['subgrupo_id'])) {
            $inscripcion->update(['subgrupo_id' => null]);

            return back()->with('success', 'Participante retirado del subgrupo.');
        }

        DB::transaction(function () use ($validated, $inscripcion) {
            $subgrupo = Subgrupo::lockForUpdate()->findOrFail($validated['subgrupo_id']);
            $inscripcion = Inscripcion::lockForUpdate()->findOrFail($inscripcion->id);

            if ((int) $subgrupo->grupo_id !== (int) $inscripcion->grupo_id) {
                throw ValidationException::withMessages([
                    'subgrupo_id' => 'El subgrupo no pertenece al grupo de la inscripción.',
                ]);
            }

            if (! $subgrupo->activo) {
                throw ValidationException::withMessages([
                    'subgrupo_id' => 'El subgrupo seleccionado no está activo.',
                ]);
            }

            $ocupacion = Inscripcion::where('subgrupo_id', $subgrupo->id)
                ->where('id', '!=', $inscripcion->id)
                ->count();

            if ($ocupacion >= $subgrupo->capacidad_maxima) {
                throw ValidationException::withMessages([
                    'subgrupo_id' => 'El subgrupo ya no tiene cupos disponibles.',
                ]);
            }

            $inscripcion->update(['subgrupo_id' => $subgrupo->id]);
        });

        return back()->with('success', 'Subgrupo actualizado exitosamente.');
    }

    public function destroy(Inscripcion $inscripcion)
    {
        $this->authorizeInscripcion($inscripcion);
        $inscripcion->delete();

        return Redirect::route('inscripciones.index')
            ->with('success', 'Inscripción eliminada exitosamente.');
    }

    private function validateGrupo(int|string $grupoId, int|string $paqueteId): Grupo
    {
        $grupo = Grupo::with('paquete')->findOrFail($grupoId);

        if ((int) $grupo->paquete_id !== (int) $paqueteId) {
            throw ValidationException::withMessages([
                'grupo_id' => 'El grupo seleccionado no pertenece al paquete.',
            ]);
        }

        if (! $grupo->activo || ! $grupo->paquete?->activo) {
            throw ValidationException::withMessages([
                'grupo_id' => 'El paquete o grupo seleccionado no está activo.',
            ]);
        }

        return $grupo;
    }

    private function grupoSinCapacidad(Grupo $grupo, ?int $exceptInscripcionId = null): bool
    {
        if ($grupo->capacidad === null) {
            return false;
        }

        $ocupacion = $grupo->inscripciones()
            ->when($exceptInscripcionId, fn ($query) => $query->where('id', '!=', $exceptInscripcionId))
            ->count();

        return $ocupacion >= $grupo->capacidad;
    }

    private function inscripcionDuplicada(int|string $hijoId, int|string $paqueteId, ?int $exceptId = null): bool
    {
        return Inscripcion::where('hijo_id', $hijoId)
            ->where('paquete_id', $paqueteId)
            ->when($exceptId, fn ($query) => $query->whereKeyNot($exceptId))
            ->exists();
    }

    private function authorizeInscripcion(Inscripcion $inscripcion): void
    {
        if (! Auth::user()->is_admin && (int) $inscripcion->usuario_id !== (int) Auth::id()) {
            abort(403, 'No tienes permisos para administrar esta inscripción.');
        }
    }

    private function getHijosForForm()
    {
        $query = Hijo::with([
            'user:id,name',
            'inscripciones:id,hijo_id,paquete_id',
            'inscripciones.paquete:id,nombre',
        ])->orderBy('nombres');

        if (! Auth::user()->is_admin) {
            $query->where('user_id', Auth::id());
        }

        return $query->get();
    }
}
