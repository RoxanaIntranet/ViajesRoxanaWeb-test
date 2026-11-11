<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcModeScan;
use App\Models\Subgrupo;
use App\Services\NfcItinerarioAvisoService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class NfcItinerarioController extends Controller
{
    public function __construct(private NfcItinerarioAvisoService $avisos) {}

    public function index()
    {
        $grupos = Grupo::query()
            ->with('paquete:id,nombre,destino')
            ->withCount([
                'subgrupos',
                'subgrupos as avisos_vivos_count' => fn ($query) => $query->whereHas('avisoNfc'),
            ])
            ->where('activo', true)
            ->whereDate('fecha_inicio', '<=', today())
            ->whereDate('fecha_fin', '>=', today())
            ->orderBy('nombre')
            ->get()
            ->map(fn (Grupo $grupo) => [
                'id' => $grupo->id,
                'nombre' => $grupo->nombre,
                'destino' => $grupo->paquete?->destino ?: $grupo->paquete?->nombre,
                'subgrupos_count' => $grupo->subgrupos_count,
                'avisos_vivos_count' => $grupo->avisos_vivos_count,
                'activo' => $grupo->avisos_vivos_count > 0,
            ]);

        return Inertia::render('NfcModes/Index', [
            'grupos' => $grupos,
        ]);
    }

    public function show(Request $request, Grupo $grupo)
    {
        abort_unless($grupo->activo, 404);

        $fecha = $this->fechaDelViaje($request, $grupo);
        $grupo->load([
            'paquete:id,nombre,destino',
            'subgrupos' => fn ($query) => $query->orderBy('nombre'),
        ]);

        $avisos = NfcAvisoSubgrupo::query()
            ->with('itinerario:id,grupo_id,fecha,hora,titulo,mensaje,visibility')
            ->where('grupo_id', $grupo->id)
            ->get()
            ->keyBy('subgrupo_id');

        $alumnos = $grupo->inscripciones()
            ->whereNotNull('hijo_id')
            ->with(['hijo:id,nombres', 'subgrupo:id,nombre'])
            ->get()
            ->map(fn ($inscripcion) => [
                'id' => $inscripcion->hijo_id,
                'nombre' => $inscripcion->hijo?->nombres,
                'subgrupo' => $inscripcion->subgrupo?->nombre,
            ])
            ->filter(fn (array $alumno) => filled($alumno['nombre']))
            ->sortBy('nombre')
            ->values();

        return Inertia::render('NfcModes/Show', [
            'grupo' => [
                'id' => $grupo->id,
                'nombre' => $grupo->nombre,
                'destino' => $grupo->paquete?->destino ?: $grupo->paquete?->nombre,
                'itinerario' => route('grupos.itinerario.index', $grupo),
            ],
            'fecha' => $fecha,
            'dias' => $grupo->itinerarioAgrupadoPorDia(),
            'subgrupos' => $grupo->subgrupos->map(function (Subgrupo $subgrupo) use ($avisos) {
                $aviso = $avisos->get($subgrupo->id);

                return [
                    'id' => $subgrupo->id,
                    'nombre' => $subgrupo->nombre,
                    'aviso' => $aviso ? [
                        'itinerario_id' => $aviso->grupo_itinerario_id,
                        'etiqueta' => $aviso->itinerario?->etiquetaCorta(),
                        'visibility' => $aviso->visibility,
                    ] : null,
                ];
            })->values(),
            'alumnos' => $alumnos,
            'avance' => $this->avance($grupo, $avisos),
            'escaneos' => $this->escaneos($grupo),
        ]);
    }

    public function activar(Request $request, Grupo $grupo)
    {
        [$item, $ids, $visibility] = $this->datos($request);

        try {
            $cantidad = $this->avisos->activar($grupo, $item, $ids, $visibility, $request->user());
        } catch (ValidationException $exception) {
            return back()->withErrors($exception->errors());
        }

        return back()->with('success', "{$item->tituloVisible()} quedó activo en {$cantidad} subgrupo(s). Los demás siguen con su aviso.");
    }

    public function desactivar(Request $request, Grupo $grupo)
    {
        [$item, $ids] = $this->datos($request);

        try {
            $cantidad = $this->avisos->desactivar($grupo, $item, $ids);
        } catch (ValidationException $exception) {
            return back()->withErrors($exception->errors());
        }

        return back()->with('success', $cantidad
            ? "{$item->tituloVisible()} quedó desactivado en {$cantidad} subgrupo(s)."
            : 'Esos subgrupos no tenían este mensaje activo.');
    }

    public function quitar(Grupo $grupo, Subgrupo $subgrupo)
    {
        try {
            $this->avisos->quitar($grupo, $subgrupo);
        } catch (ValidationException $exception) {
            return back()->withErrors($exception->errors());
        }

        return back()->with('success', "{$subgrupo->nombre} quedó sin aviso al escanear.");
    }

    public function enviar(Request $request, Grupo $grupo)
    {
        $individual = $request->filled('hijo_id');
        [$item, $ids, $visibility] = $this->datos($request, ! $individual);
        $force = $request->boolean('force_resend');

        try {
            if ($individual) {
                $hijo = Hijo::query()->findOrFail((int) $request->input('hijo_id'));
                $resultado = $this->avisos->enviarAlumno($grupo, $item, $hijo, $visibility, $request->user(), $force);
                $mensaje = match ($resultado['status']) {
                    'queued', 'skipped', 'recorded', 'failed' => 'El aviso de '.$hijo->nombres.' quedó en cola.',
                    'duplicate' => $hijo->nombres.' ya recibió este mensaje hoy.',
                    default => $resultado['message'],
                };

                return back()->with($resultado['status'] === 'duplicate' ? 'error' : 'success', $mensaje);
            }

            $alcance = $request->input('alcance', 'subgrupo');
            $conteo = $this->avisos->enviarSubgrupos($grupo, $item, $ids, $visibility, $request->user(), $force, $alcance);
        } catch (ValidationException $exception) {
            return back()->withErrors($exception->errors());
        }

        $mensaje = "En cola: {$conteo['enviados']}. Ya lo tenían hoy: {$conteo['duplicados']}. Sin envío: {$conteo['ausentes']}.";
        if ($request->input('alcance') === 'asistieron') {
            $mensaje .= " Sin Asistió hoy: {$conteo['omitidos']}.";
        }

        return back()->with('success', $mensaje);
    }

    /**
     * @return array{0: GrupoItinerario, 1: list<int>, 2: string}
     */
    private function datos(Request $request, bool $requiereSubgrupos = true): array
    {
        $validated = $request->validate([
            'grupo_itinerario_id' => ['required', 'integer', 'exists:grupo_itinerarios,id'],
            'subgrupo_ids' => [$requiereSubgrupos ? 'required' : 'nullable', 'array', $requiereSubgrupos ? 'min:1' : 'nullable'],
            'subgrupo_ids.*' => ['integer'],
            'visibility' => ['required', Rule::in(NfcAvisoSubgrupo::VISIBILIDADES)],
            'hijo_id' => ['nullable', 'integer', 'exists:hijos,id'],
            'force_resend' => ['nullable', 'boolean'],
            'alcance' => ['nullable', Rule::in(['subgrupo', 'asistieron'])],
        ]);

        $item = GrupoItinerario::query()->findOrFail($validated['grupo_itinerario_id']);

        return [$item, array_map('intval', $validated['subgrupo_ids'] ?? []), $validated['visibility']];
    }

    /**
     * Cuántos alumnos de los subgrupos con este aviso ya fueron escaneados hoy.
     * Sirve para que varios TC vean el mismo avance sin pisarse.
     *
     * @param  \Illuminate\Support\Collection<int, NfcAvisoSubgrupo>  $avisos
     * @return array<int, array{escaneados:int,total:int,faltantes:list<string>,faltantes_restantes:int}>
     */
    private function avance(Grupo $grupo, $avisos): array
    {
        $inscritos = Inscripcion::query()
            ->where('grupo_id', $grupo->id)
            ->whereNotNull('hijo_id')
            ->with('hijo:id,nombres')
            ->get();

        $vistos = NfcModeScan::query()
            ->where('grupo_id', $grupo->id)
            ->whereDate('created_at', today())
            ->where(fn ($query) => $query
                ->whereIn('status', [NfcModeScan::STATUS_QUEUED, NfcModeScan::STATUS_RECORDED, 'skipped'])
                ->orWhere('recipients', '>', 0))
            ->get(['hijo_id', 'grupo_itinerario_id']);

        return $avisos
            ->groupBy('grupo_itinerario_id')
            ->map(function ($filas) use ($inscritos, $vistos) {
                $alumnos = $inscritos->whereIn('subgrupo_id', $filas->pluck('subgrupo_id')->all());
                $escaneados = $vistos
                    ->where('grupo_itinerario_id', $filas->first()->grupo_itinerario_id)
                    ->pluck('hijo_id');
                $faltantes = $alumnos
                    ->reject(fn (Inscripcion $inscripcion) => $escaneados->contains($inscripcion->hijo_id))
                    ->map(fn (Inscripcion $inscripcion) => $inscripcion->hijo?->nombres)
                    ->filter()
                    ->values();

                return [
                    'escaneados' => $alumnos->filter(fn (Inscripcion $inscripcion) => $escaneados->contains($inscripcion->hijo_id))->count(),
                    'total' => $alumnos->count(),
                    'faltantes' => $faltantes->take(8)->all(),
                    'faltantes_restantes' => max(0, $faltantes->count() - 8),
                ];
            })
            ->all();
    }

    /**
     * @return list<array{id:int,alumno:string,titulo:string,scanner:string,status:string,created_at:?string}>
     */
    private function escaneos(Grupo $grupo): array
    {
        return NfcModeScan::query()
            ->with(['hijo:id,nombres', 'scanner:id,name', 'itinerario:id,titulo,hora,mensaje'])
            ->where('grupo_id', $grupo->id)
            ->latest('id')
            ->limit(12)
            ->get()
            ->map(fn (NfcModeScan $scan) => [
                'id' => $scan->id,
                'alumno' => $scan->hijo?->nombres ?: 'Alumno sin vincular',
                'titulo' => $scan->itinerario?->tituloVisible() ?: $scan->checkpoint_name,
                'scanner' => $scan->scanner?->name ?: 'Equipo',
                'status' => $scan->status,
                'created_at' => $scan->created_at?->toIso8601String(),
            ])
            ->all();
    }

    private function fechaDelViaje(Request $request, Grupo $grupo): string
    {
        $fecha = (string) $request->query('fecha', today()->toDateString());
        $dias = $grupo->diasDelViaje()->map(fn ($dia) => $dia->toDateString());

        if ($dias->contains($fecha)) {
            return $fecha;
        }

        if ($dias->contains(today()->toDateString())) {
            return today()->toDateString();
        }

        return $dias->first() ?: today()->toDateString();
    }
}
