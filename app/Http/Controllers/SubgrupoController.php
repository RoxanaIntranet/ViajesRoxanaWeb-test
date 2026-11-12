<?php

namespace App\Http\Controllers;

use App\Actions\AssignSubgrupo;
use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Participante;
use App\Models\Subgrupo;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SubgrupoController extends Controller
{
    public function index(): Response|JsonResponse
    {
        $search = request('search');

        $subgrupos = Subgrupo::with(['grupo.paquete'])
            ->withCount('inscripciones')
            ->when($search, function ($query, $search) {
                return $query->where(function ($q) use ($search) {
                    $q->where('nombre', 'like', '%'.$search.'%')
                        ->orWhere('nombre_encargado_principal', 'like', '%'.$search.'%')
                        ->orWhere('nombre_encargado_secundario', 'like', '%'.$search.'%')
                        ->orWhereHas('grupo', function ($query) use ($search) {
                            $query->where('nombre', 'like', '%'.$search.'%');
                        });
                });
            })
            ->orderBy('created_at', 'desc')
            ->paginate(12)
            ->withQueryString();

        if (request()->wantsJson()) {
            return response()->json([
                'success' => true,
                'data' => $subgrupos,
            ]);
        }

        $filters = request()->only(['search']);
        return Inertia::render('Subgrupos/Index', compact('subgrupos', 'filters'));
    }

    public function show(Subgrupo $subgrupo): Response|JsonResponse
    {
        $subgrupo->load(['grupo.paquete', 'tc:id,name'])
            ->loadCount(['inscripciones', 'participantesPendientes']);

        if (request()->wantsJson()) {
            return response()->json([
                'success' => true,
                'data' => $subgrupo,
            ]);
        }

        $grupo = $subgrupo->grupo;
        $subgrupo->status = $this->calcularEstado($grupo->fecha_inicio, $grupo->fecha_fin);

        // Get search parameter
        $search = request('search');

        $inscripciones = $subgrupo->inscripciones()
            ->with([
                'hijo' => function ($query) {
                    $query->select(
                        'id', 'nombres', 'doc_tipo', 'doc_numero', 'fecha_nacimiento', 'porcentaje_perfil'
                    )
                        ->with([
                            'saludFicha:id,hijo_id,porcentaje_salud',
                            'nutricionFicha:id,hijo_id,porcentaje_nutricion',
                        ])
                        ->withCount([
                            'equipajes as maletas_pequenas_count' => function ($equipajeQuery) {
                                $equipajeQuery->where('tip_maleta', Equipaje::TIPO_CABINA);
                            },
                            'equipajes as maletas_grandes_count' => function ($equipajeQuery) {
                                $equipajeQuery->where('tip_maleta', Equipaje::TIPO_BODEGA);
                            },
                        ]);
                },
                'user:id,name,email',
            ])
            ->when($search, function ($query, $search) {
                return $query->where(function ($q) use ($search) {
                    $q->whereHas('hijo', function ($hijoQuery) use ($search) {
                        $hijoQuery->where('nombres', 'like', '%'.$search.'%')
                            ->orWhere('doc_numero', 'like', '%'.$search.'%');
                    })
                        ->orWhereHas('user', function ($userQuery) use ($search) {
                            $userQuery->where('name', 'like', '%'.$search.'%')
                                ->orWhere('email', 'like', '%'.$search.'%');
                        });
                });
            })
            ->orderBy('created_at', 'desc')
            ->paginate(15)
            ->withQueryString();

        // Solo se asignan inscripciones ya existentes del grupo.
        $inscripcionesDisponibles = Inscripcion::where('grupo_id', $grupo->id)
            ->whereNull('subgrupo_id')
            ->with(['hijo:id,nombres,doc_tipo,doc_numero', 'user:id,name,email'])
            ->orderBy('created_at')
            ->get();

        $participantesPendientes = $subgrupo->participantesPendientes()
            ->when($search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('nombres', 'like', '%'.$search.'%')
                        ->orWhere('doc_numero', 'like', '%'.$search.'%');
                });
            })
            ->orderBy('nombres')
            ->get(['id', 'nombres', 'doc_tipo', 'doc_numero', 'fecha_nacimiento', 'subgrupo_id']);

        $participantesDisponibles = Participante::query()
            ->where('grupo_id', $grupo->id)
            ->pendientes()
            ->whereNull('subgrupo_id')
            ->orderBy('nombres')
            ->get(['id', 'nombres', 'doc_tipo', 'doc_numero']);

        $subgrupo->setAttribute(
            'ocupacion_operativa',
            $subgrupo->inscripciones_count + $subgrupo->participantes_pendientes_count
        );

        // Pass search filters
        $filters = request()->only(['search']);
        // Origen de navegación: si se abrió desde el grupo, el "volver" debe regresar ahí.
        $from = request()->query('from') === 'grupo' ? 'grupo' : null;

        return Inertia::render('Subgrupos/Show', compact(
            'subgrupo',
            'inscripciones',
            'inscripcionesDisponibles',
            'participantesPendientes',
            'participantesDisponibles',
            'filters',
            'from'
        ));
    }

    public function create(): Response
    {
        $grupos = $this->gruposParaFormulario();
        $encargados = \App\Models\User::where('rol', 5)->where('estado', true)->orderBy('name')->get(['id', 'name', 'email', 'phone']);
        $tourCoordinadores = \App\Models\User::where('rol', 3)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('Subgrupos/Create', compact('grupos', 'tourCoordinadores', 'encargados'));
    }

    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'grupo_id' => 'required|exists:grupos,id',
            'encargado_id' => ['nullable', Rule::exists('users', 'id')->where('rol', 5)->where('estado', true)],
            'tc_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 3),
            ],
            'nombre' => 'required|string|max:255',
            'descripcion' => 'nullable|string',
            'tipo_encargado_principal' => 'nullable|required_without:encargado_id|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'nombre_encargado_principal' => 'nullable|required_without:encargado_id|string|max:255',
            'celular_encargado_principal' => 'nullable|required_without:encargado_id|string|max:20',
            'email_encargado_principal' => 'nullable|email|max:255',
            'tipo_encargado_secundario' => 'nullable|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'nombre_encargado_secundario' => 'nullable|string|max:255',
            'celular_encargado_secundario' => 'nullable|string|max:20',
            'email_encargado_secundario' => 'nullable|email|max:255',
            'capacidad_maxima' => $this->reglasCapacidadMaxima($request),
            'activo' => 'boolean',
            'observaciones' => 'nullable|string',
            'url_mapa' => ['nullable', 'string', 'max:500', 'url'],
        ]);

        if (! empty($validated['encargado_id'])) {
            $encargado = \App\Models\User::findOrFail($validated['encargado_id']);
            $validated['tipo_encargado_principal'] = 'otro';
            $validated['nombre_encargado_principal'] = $encargado->name;
            $validated['celular_encargado_principal'] = $encargado->phone ?? '';
            $validated['email_encargado_principal'] = $encargado->email;
        }
        $validated['tc_id'] = ! empty($validated['tc_id']) ? $validated['tc_id'] : null;

        $subgrupo = Subgrupo::create($validated);

        if (request()->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'Subgrupo creado exitosamente',
                'data' => $subgrupo->load('grupo'),
            ], 201);
        }

        if ($request->boolean('return_to_grupo')) {
            return redirect()->route('grupos.show', $validated['grupo_id'])
                ->with('success', 'Subgrupo creado exitosamente');
        }

        return redirect()->route('subgrupos.index')
            ->with('success', 'Subgrupo creado exitosamente');
    }

    public function edit(Subgrupo $subgrupo): Response
    {
        $grupos = $this->gruposParaFormulario();
        $encargados = \App\Models\User::where('rol', 5)->where('estado', true)->orderBy('name')->get(['id', 'name', 'email', 'phone']);
        $tourCoordinadores = \App\Models\User::where('rol', 3)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('Subgrupos/Edit', compact('subgrupo', 'grupos', 'tourCoordinadores', 'encargados'));
    }

    public function update(Request $request, Subgrupo $subgrupo): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'grupo_id' => 'required|exists:grupos,id',
            'encargado_id' => ['nullable', Rule::exists('users', 'id')->where('rol', 5)->where('estado', true)],
            'tc_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 3),
            ],
            'nombre' => 'required|string|max:255',
            'descripcion' => 'nullable|string',
            'tipo_encargado_principal' => 'nullable|required_without:encargado_id|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'nombre_encargado_principal' => 'nullable|required_without:encargado_id|string|max:255',
            'celular_encargado_principal' => 'nullable|required_without:encargado_id|string|max:20',
            'email_encargado_principal' => 'nullable|email|max:255',
            'tipo_encargado_secundario' => 'nullable|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'nombre_encargado_secundario' => 'nullable|string|max:255',
            'celular_encargado_secundario' => 'nullable|string|max:20',
            'email_encargado_secundario' => 'nullable|email|max:255',
            'capacidad_maxima' => $this->reglasCapacidadMaxima($request, $subgrupo),
            'activo' => 'boolean',
            'observaciones' => 'nullable|string',
            'url_mapa' => ['nullable', 'string', 'max:500', 'url'],
        ]);

        if (! empty($validated['encargado_id'])) {
            $encargado = \App\Models\User::findOrFail($validated['encargado_id']);
            $validated['tipo_encargado_principal'] = 'otro';
            $validated['nombre_encargado_principal'] = $encargado->name;
            $validated['celular_encargado_principal'] = $encargado->phone ?? '';
            $validated['email_encargado_principal'] = $encargado->email;
        }
        $validated['tc_id'] = ! empty($validated['tc_id']) ? $validated['tc_id'] : null;

        $subgrupo->update($validated);

        if (request()->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'Subgrupo actualizado exitosamente',
                'data' => $subgrupo->load('grupo'),
            ]);
        }

        return redirect()->route('subgrupos.index')
            ->with('success', 'Subgrupo actualizado exitosamente');
    }

    public function destroy(Subgrupo $subgrupo): RedirectResponse|JsonResponse
    {
        if ($subgrupo->inscripciones()->exists() || $subgrupo->participantesPendientes()->exists()) {
            if (request()->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se puede eliminar el subgrupo porque tiene participantes asignados',
                ], 422);
            }

            return redirect()->route('subgrupos.index')
                ->with('error', 'No se puede eliminar el subgrupo porque tiene participantes asignados');
        }

        $subgrupo->delete();

        if (request()->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'Subgrupo eliminado exitosamente',
            ]);
        }

        if ($grupoId = request()->input('return_to_grupo')) {
            return redirect()->route('grupos.show', $grupoId)
                ->with('success', 'Subgrupo eliminado exitosamente');
        }

        return redirect()->route('subgrupos.index')
            ->with('success', 'Subgrupo eliminado exitosamente');
    }

    public function getByGrupo(Grupo $grupo): JsonResponse
    {
        $subgrupos = $grupo->subgrupos()
            ->activos()
            ->conCapacidad()
            ->get();

        return response()->json([
            'success' => true,
            'data' => $subgrupos,
        ]);
    }

    /**
     * Asigna en bloque plazas vinculadas o pendientes del padrón.
     */
    public function assignInscripciones(
        Request $request,
        Subgrupo $subgrupo,
        AssignSubgrupo $assignSubgrupo
    ): RedirectResponse {
        $validated = $request->validate([
            'inscripcion_ids' => 'nullable|array|required_without:participante_ids',
            'inscripcion_ids.*' => 'integer|distinct|exists:inscripciones,id',
            'participante_ids' => 'nullable|array|required_without:inscripcion_ids',
            'participante_ids.*' => 'integer|distinct|exists:participantes,id',
        ]);

        $assignSubgrupo->many(
            $subgrupo->id,
            $validated['inscripcion_ids'] ?? [],
            $validated['participante_ids'] ?? []
        );

        return back()->with('success', 'Participantes asignados exitosamente.');
    }

    public function toggleStatus(Request $request, Subgrupo $subgrupo): JsonResponse|RedirectResponse
    {
        $subgrupo->update(['activo' => ! $subgrupo->activo]);

        $message = $subgrupo->activo ? 'Subgrupo activado' : 'Subgrupo desactivado';

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'data' => $subgrupo,
            ]);
        }

        if ($grupoId = $request->input('return_to_grupo')) {
            return redirect()->route('grupos.show', $grupoId)
                ->with('success', $message);
        }

        return redirect()->back()->with('success', $message);
    }

    public function updateGps(Request $request, Subgrupo $subgrupo): RedirectResponse
    {
        $data = $request->validate([
            'url_mapa' => ['nullable', 'string', 'max:500', 'url'],
            'gps_activo' => ['required', 'boolean'],
        ]);
        $subgrupo->update($data);

        return redirect()->back()->with('success', 'GPS del subgrupo actualizado.');
    }

    /**
     * La suma de capacidades de los subgrupos no puede superar la del grupo.
     */
    private function reglasCapacidadMaxima(Request $request, ?Subgrupo $subgrupo = null): array
    {
        return [
            'required',
            'integer',
            'min:1',
            function (string $attribute, mixed $value, \Closure $fail) use ($request, $subgrupo) {
                if ($subgrupo && (int) $value < $subgrupo->ocupacionOperativa()) {
                    $fail("La capacidad no puede ser menor que la ocupación actual ({$subgrupo->ocupacionOperativa()} participantes).");

                    return;
                }

                $grupo = Grupo::query()->find($request->input('grupo_id'));
                if (! $grupo) {
                    return;
                }

                // Al editar en el mismo grupo, su cupo actual se libera para el recálculo.
                $exceptoId = $subgrupo && (int) $subgrupo->grupo_id === (int) $grupo->id
                    ? $subgrupo->id
                    : null;
                $disponible = $grupo->capacidadDisponibleParaSubgrupos($exceptoId);

                if (! $grupo->permiteCapacidadSubgrupo((int) $value, $exceptoId)) {
                    $cupos = $disponible ?? 0;
                    $fail("La suma de capacidades de los subgrupos no puede superar la del grupo ({$grupo->capacidad} personas). Quedan {$cupos} cupos disponibles.");
                }
            },
        ];
    }

    private function gruposParaFormulario()
    {
        return Grupo::with('paquete')
            ->activos()
            ->withSum('subgrupos as capacidad_asignada_subgrupos', 'capacidad_maxima')
            ->get();
    }

    private function calcularEstado($fechaInicio, $fechaFin): string
    {
        $today = Carbon::now();
        $inicio = Carbon::parse($fechaInicio);
        $fin = Carbon::parse($fechaFin);

        if ($inicio <= $today && $today <= $fin) {
            return 'en_curso';
        }

        return $inicio > $today ? 'proximo' : 'finalizado';
    }
}
