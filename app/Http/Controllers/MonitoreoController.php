<?php

namespace App\Http\Controllers;

use App\Models\Inscripcion;
use App\Models\Participante;
use App\Models\PresenciaViaje;
use App\Models\Subgrupo;
use App\Models\User;
use App\Services\MonitoreoBusService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class MonitoreoController extends Controller
{
    public function __construct(private MonitoreoBusService $monitoreo) {}

    public function index()
    {
        $user = $this->usuarioAutorizado();

        $subgrupos = Subgrupo::query()
            ->with([
                'grupo:id,nombre,fecha_inicio,fecha_fin,doctor_id,paquete_id',
                'grupo.paquete:id,nombre,destino',
                'tc:id,name',
            ])
            ->withCount('inscripciones')
            ->conViajeEnCursoHoy()
            ->when($user->isTc() && ! $user->isAdmin(), fn ($query) => $query->where('tc_id', $user->id))
            ->when($user->isDoctor() && ! $user->isAdmin() && ! $user->isTc(), function ($query) use ($user) {
                $query->whereHas('grupo', fn ($grupo) => $grupo->where('doctor_id', $user->id));
            })
            ->orderBy('nombre')
            ->get();

        return Inertia::render('Monitoreo/Index', [
            'subgrupos' => $subgrupos,
            'volver' => $this->volver($user),
        ]);
    }

    public function show(Subgrupo $subgrupo)
    {
        $this->usuarioAutorizado($subgrupo);
        $subgrupo->load([
            'grupo:id,nombre,fecha_inicio,fecha_fin,ver_fichas,paquete_id',
            'grupo.paquete:id,nombre,destino',
            'tc:id,name',
        ]);

        $enCurso = $subgrupo->viajeEnCursoHoy();

        return Inertia::render('Monitoreo/Show', [
            'subgrupo' => [
                'id' => $subgrupo->id,
                'nombre' => $subgrupo->nombre,
                'grupo' => $subgrupo->grupo?->nombre,
                'paquete' => $subgrupo->grupo?->paquete?->nombre,
                'destino' => $subgrupo->grupo?->paquete?->destino,
                'tc' => $subgrupo->tc?->name,
            ],
            'enCurso' => $enCurso,
            'fecha' => now()->toDateString(),
            'alumnos' => $enCurso ? $this->monitoreo->alumnos($subgrupo) : [],
        ]);
    }

    public function presencia(Request $request, Subgrupo $subgrupo)
    {
        $user = $this->usuarioAutorizado($subgrupo);

        if (! $subgrupo->viajeEnCursoHoy()) {
            return back()->withErrors([
                'presencia' => 'Este subgrupo no tiene viaje en curso hoy.',
            ]);
        }

        $validated = $request->validate([
            'tipo' => ['required', Rule::in(['hijo', 'participante'])],
            'id' => ['required', 'integer'],
            'estado' => ['required', Rule::in(PresenciaViaje::ESTADOS)],
        ]);

        if ($validated['tipo'] === 'hijo') {
            $pertenece = Inscripcion::query()
                ->where('subgrupo_id', $subgrupo->id)
                ->where('hijo_id', $validated['id'])
                ->exists();
            $hijoId = (int) $validated['id'];
            $participanteId = null;
        } else {
            $pertenece = Participante::query()
                ->where('subgrupo_id', $subgrupo->id)
                ->where('estado', Participante::ESTADO_PENDIENTE)
                ->whereKey($validated['id'])
                ->exists();
            $hijoId = null;
            $participanteId = (int) $validated['id'];
        }

        if (! $pertenece) {
            return back()->withErrors([
                'presencia' => 'Ese alumno no está en este subgrupo.',
            ]);
        }

        try {
            PresenciaViaje::registrar(
                $subgrupo->id,
                $hijoId,
                $participanteId,
                $validated['estado'],
                $user->id,
            );
        } catch (ValidationException $exception) {
            return back()->withErrors($exception->errors());
        }

        return back();
    }

    public function limpiarPresencia(Subgrupo $subgrupo)
    {
        $this->usuarioAutorizado($subgrupo);

        if (! $subgrupo->viajeEnCursoHoy()) {
            return back()->withErrors([
                'presencia' => 'Este subgrupo no tiene viaje en curso hoy.',
            ]);
        }

        $cantidad = PresenciaViaje::limpiarDia($subgrupo->id);

        return back()->with('success', $cantidad
            ? "Se limpió la asistencia de hoy ({$cantidad}). La lista volvió a Sin confirmar."
            : 'No había asistencia marcada hoy.');
    }

    private function usuarioAutorizado(?Subgrupo $subgrupo = null): User
    {
        $user = auth()->user();
        abort_unless($user instanceof User && $user->puedeVerMonitoreo($subgrupo), 403);

        return $user;
    }

    /**
     * @return array{href: string, label: string}
     */
    private function volver(User $user): array
    {
        if ($user->isAdmin()) {
            return ['href' => route('dashboard'), 'label' => 'Ir al dashboard'];
        }

        if ($user->isTc()) {
            return ['href' => route('dashboard-tc'), 'label' => 'Volver a mis subgrupos'];
        }

        return ['href' => route('dashboard-doctor'), 'label' => 'Volver a mis grupos'];
    }
}
