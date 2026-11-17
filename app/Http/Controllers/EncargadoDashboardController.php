<?php

namespace App\Http\Controllers;

use App\Actions\AssignSubgrupo;
use App\Models\PresenciaViaje;
use App\Models\Subgrupo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class EncargadoDashboardController extends Controller
{
    private function authorizeUser(Request $request): void
    {
        abort_unless($request->user()?->isEncargado() && $request->user()->estado, 403);
    }

    public function index(Request $request)
    {
        $this->authorizeUser($request);
        $subgrupos = Subgrupo::where('encargado_id', $request->user()->id)
            ->with(['grupo:id,nombre', 'grupo.itinerarios', 'tc:id,name,phone',
                'inscripciones.hijo.pulseraNfc:id,hijo_id,tipo,estado,nombre',
                'participantesPendientes.pulseraNfc:id,participante_id,tipo,estado,nombre'])
            ->orderBy('nombre')->get();
        $registros = DB::table('encargado_registros')->whereIn('subgrupo_id', $subgrupos->modelKeys())
            ->orderByDesc('id')->get();
        $presencias = DB::table('presencias_viaje')
            ->whereIn('subgrupo_id', $subgrupos->modelKeys())
            ->whereDate('fecha', now()->toDateString())
            ->get();
        $data = $subgrupos->map(function ($subgrupo) use ($registros, $presencias) {
            $historial = $registros->where('subgrupo_id', $subgrupo->id)->values();
            $presenciasSubgrupo = $presencias->where('subgrupo_id', $subgrupo->id)->values();
            $alumnos = $subgrupo->inscripciones->map(fn ($i) => [
                'id' => $i->id, 'tipo' => 'inscripcion', 'nombre' => $i->hijo?->nombres ?? 'Alumno',
                'hijo_id' => $i->hijo_id,
                'vinculado' => true,
                'habitacion' => $i->habitacion,
                'pulsera' => (bool) ($i->hijo?->pulseraNfc && (int) $i->hijo->pulseraNfc->estado === 2),
                'pulsera_nombre' => $i->hijo?->pulseraNfc?->nombre,
                'pulsera_puesta' => (bool) $i->pulsera_puesta,
            ])->concat($subgrupo->participantesPendientes->map(fn ($p) => [
                'id' => $p->id, 'tipo' => 'participante', 'nombre' => $p->nombres,
                'hijo_id' => null,
                'vinculado' => false,
                'habitacion' => $p->habitacion,
                'pulsera' => (bool) ($p->pulseraNfc && (int) $p->pulseraNfc->estado === 2),
                'pulsera_nombre' => $p->pulseraNfc?->nombre,
                'pulsera_puesta' => (bool) $p->pulsera_puesta,
            ]))->map(function ($alumno) use ($historial, $presenciasSubgrupo) {
                $presencia = $presenciasSubgrupo->first(function ($p) use ($alumno) {
                    if ($alumno['tipo'] === 'inscripcion') {
                        return (int) $p->hijo_id === (int) $alumno['hijo_id'];
                    }

                    return (int) $p->participante_id === (int) $alumno['id'];
                });
                if ($presencia) {
                    $alumno['viaje'] = $presencia->estado === 'asistio' ? 'viajo' : 'no_viajo';
                } else {
                    $alumno['viaje'] = null;
                }
                $alumno['asistencias'] = $historial->filter(fn ($r) => (int) $r->{$alumno['tipo'].'_id'} === (int) $alumno['id'] && in_array($r->estado, ['asistio', 'no_asistio']))->unique('actividad_id')->values();
                return $alumno;
            })->values();
            return [
                'id' => $subgrupo->id, 'nombre' => $subgrupo->nombre, 'activo' => $subgrupo->activo,
                'grupo' => $subgrupo->grupo?->nombre, 'tc' => $subgrupo->tc,
                'alumnos' => $alumnos, 'historial' => $historial->take(100)->values(),
                'actividades' => $subgrupo->grupo?->itinerarios->sortBy(fn ($a) => $a->fecha.' '.$a->hora)->map(fn ($a) => $a->toListado())->values(),
            ];
        });
        return Inertia::render('EncargadoDashboard/Index', ['subgrupos' => $data, 'actualizado' => now()->toIso8601String()]);
    }

    public function store(Request $request, Subgrupo $subgrupo, AssignSubgrupo $assign)
    {
        $this->authorizeUser($request);
        abort_unless((int) $subgrupo->encargado_id === $request->user()->id && $subgrupo->activo, 403);
        $data = $request->validate([
            'tipo' => ['required', Rule::in(['inscripcion', 'participante'])],
            'alumno_id' => ['required', 'integer'],
            'estado' => ['required', Rule::in(['viajo', 'no_viajo', 'asistio', 'no_asistio', 'retirado', 'observacion'])],
            'actividad_id' => ['nullable', 'required_if:estado,asistio,no_asistio', Rule::exists('grupo_itinerarios', 'id')->where('grupo_id', $subgrupo->grupo_id)],
            'observacion' => ['nullable', 'string', 'max:2000'],
        ]);
        DB::transaction(function () use ($request, $subgrupo, $data, $assign) {
            $subgrupo = Subgrupo::lockForUpdate()->findOrFail($subgrupo->id);
            abort_unless((int) $subgrupo->encargado_id === $request->user()->id && $subgrupo->activo, 403);
            $alumno = ($data['tipo'] === 'inscripcion' ? $subgrupo->inscripciones() : $subgrupo->participantesPendientes())
                ->lockForUpdate()->findOrFail($data['alumno_id']);

            if (in_array($data['estado'], ['viajo', 'no_viajo'], true)) {
                $hijoId = $data['tipo'] === 'inscripcion' ? $alumno->hijo_id : null;
                $participanteId = $data['tipo'] === 'participante' ? $alumno->id : null;
                PresenciaViaje::registrar(
                    $subgrupo->id,
                    $hijoId,
                    $participanteId,
                    $data['estado'] === 'viajo' ? PresenciaViaje::ASISTIO : PresenciaViaje::NO_ASISTIO,
                    $request->user()->id,
                );
                if ($data['estado'] === 'no_viajo') {
                    $alumno->update([
                        'habitacion' => null,
                        'pulsera_puesta' => false,
                        'pulsera_puesta_at' => null,
                    ]);
                }
            } else {
                if ($this->didNotAttendToday($subgrupo, $alumno, $data['tipo'])) {
                    throw ValidationException::withMessages([
                        'estado' => 'No se puede registrar una actividad para un alumno que no asistió al viaje.',
                    ]);
                }
                DB::table('encargado_registros')->insert([
                    'subgrupo_id' => $subgrupo->id, 'usuario_id' => $request->user()->id,
                    $data['tipo'].'_id' => $alumno->id,
                    'alumno' => $data['tipo'] === 'inscripcion' ? ($alumno->hijo?->nombres ?? 'Alumno') : $alumno->nombres,
                    'actividad_id' => in_array($data['estado'], ['asistio', 'no_asistio']) ? $data['actividad_id'] : null,
                    'estado' => $data['estado'], 'observacion' => $data['observacion'] ?? null,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            if ($data['estado'] === 'retirado') {
                $data['tipo'] === 'inscripcion' ? $assign->toInscription($alumno->id, null) : $assign->toParticipant($alumno->id, null);
            }
        });
        return back()->with('success', 'Registro guardado.');
    }

    public function updateRoom(Request $request, Subgrupo $subgrupo)
    {
        $this->authorizeUser($request);
        abort_unless((int) $subgrupo->encargado_id === $request->user()->id && $subgrupo->activo, 403);

        $data = $request->validate([
            'tipo' => ['required', Rule::in(['inscripcion', 'participante'])],
            'alumno_id' => ['required', 'integer'],
            'habitacion' => ['nullable', 'string', 'max:40'],
        ]);

        $alumno = ($data['tipo'] === 'inscripcion' ? $subgrupo->inscripciones() : $subgrupo->participantesPendientes())
            ->findOrFail($data['alumno_id']);
        if ($this->didNotAttendToday($subgrupo, $alumno, $data['tipo'])) {
            throw ValidationException::withMessages([
                'habitacion' => 'No se puede asignar habitación a un alumno que no asistió al viaje.',
            ]);
        }
        $habitacion = trim((string) ($data['habitacion'] ?? ''));
        $alumno->update(['habitacion' => $habitacion === '' ? null : $habitacion]);

        return back()->with('success', 'Habitación actualizada.');
    }

    public function updateBraceletWorn(Request $request, Subgrupo $subgrupo)
    {
        $this->authorizeUser($request);
        abort_unless((int) $subgrupo->encargado_id === $request->user()->id && $subgrupo->activo, 403);

        $data = $request->validate([
            'tipo' => ['required', Rule::in(['inscripcion', 'participante'])],
            'alumno_id' => ['required', 'integer'],
            'pulsera_puesta' => ['required', 'boolean'],
        ]);
        $alumno = ($data['tipo'] === 'inscripcion' ? $subgrupo->inscripciones() : $subgrupo->participantesPendientes())
            ->findOrFail($data['alumno_id']);
        $puesta = (bool) $data['pulsera_puesta'];
        $alumno->update(['pulsera_puesta' => $puesta, 'pulsera_puesta_at' => $puesta ? now() : null]);

        return back()->with('success', 'Estado de pulsera actualizado.');
    }

    private function didNotAttendToday(Subgrupo $subgrupo, $alumno, string $tipo): bool
    {
        $presencia = PresenciaViaje::actual(
            $subgrupo->id,
            $tipo === 'inscripcion' ? $alumno->hijo_id : null,
            $tipo === 'participante' ? $alumno->id : null,
        );

        return $presencia?->estado === PresenciaViaje::NO_ASISTIO;
    }
}
