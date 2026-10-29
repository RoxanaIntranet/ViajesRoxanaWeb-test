<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Actions\VincularPreinscripcion;
use App\Jobs\SendHijoRegistradoEmailJob;
use App\Jobs\SendHijoVinculacionWhatsAppJob;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\NutricionFicha;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\User;
use App\Services\FichasCompletasPdf;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class HijoController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $search = $this->searchTerm($request);
        $hijosQuery = $this->hijosWithPulseraQuery($search);

        // Si no es admin, mostrar solo sus propios datos
        if (! Auth::user()->is_admin) {
            $user = User::with(['hijos' => $hijosQuery])->findOrFail(Auth::id());

            return Inertia::render('Hijos/Index', [
                'users' => ['data' => collect([$user])],
                'filters' => $request->only(['search']),
                'isAdmin' => false,
                'pulserasDisponibles' => [],
            ]);
        }

        $query = User::with(['hijos' => $hijosQuery]);

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('dni', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhereHas('hijos', function ($hijoQuery) use ($search) {
                        $hijoQuery->where('nombres', 'like', "%{$search}%")
                            ->orWhere('doc_numero', 'like', "%{$search}%");
                    });
            });
        }

        return Inertia::render('Hijos/Index', [
            'users' => $query->orderBy('name')->paginate(10)->withQueryString(),
            'filters' => $request->only(['search']),
            'isAdmin' => true,
            'pulserasDisponibles' => $this->getPulserasDisponibles(),
        ]);
    }

    /**
     * Lista todos los hijos con su grupo y el avance de los formularios del apoderado.
     */
    public function allChildren(Request $request)
    {
        // Only admin can access this view
        if (! Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para acceder a esta vista.');
        }

        $filters = $this->allChildrenFilters($request);
        $hijos = $this->filteredHijosQuery($filters)
            ->with([
                'user:id,name,email,phone',
                'inscripciones:id,hijo_id,grupo_id,subgrupo_id',
                'inscripciones.grupo:id,nombre,ver_fichas,tipo_viaje,fecha_inicio,fecha_fin',
                'inscripciones.subgrupo:id,nombre',
                'saludFicha:id,hijo_id,porcentaje_salud',
                'nutricionFicha:id,hijo_id,porcentaje_nutricion',
                'contactosEmergencia:id,hijo_id,nombre,telefono,parentesco',
            ])
            ->withCount('equipajes')
            ->orderBy('nombres')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Hijos/AllChildren', [
            'hijos' => $hijos,
            'filters' => $filters,
            'grupos' => $this->gruposParaFiltro(),
            'isAdmin' => true,
        ]);
    }

    /**
     * PDF A4 horizontal de la lista filtrada. Cada subgrupo abre su propia
     * sección, con el resumen de salud y nutrición para la doctora.
     */
    public function exportFilteredPdf(Request $request)
    {
        if (! Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para acceder a esta vista.');
        }

        $filters = $this->allChildrenFilters($request);
        $hijos = $this->filteredHijosQuery($filters)
            ->with([
                'saludFicha',
                'nutricionFicha',
                'inscripciones.grupo:id,nombre',
                'inscripciones.subgrupo:id,nombre',
            ])
            ->orderBy('nombres')
            ->get();
        $secciones = $this->seccionesPorSubgrupo($hijos, $filters);

        return Pdf::loadView('fichas.hijos-filtrados-pdf', [
            'secciones' => $secciones,
            'total' => $hijos->count(),
            'generadoEn' => now('America/Lima')->format('d/m/Y H:i'),
            'logoSrc' => FichasCompletasPdf::logoSrc(),
        ])
            ->setPaper('a4', 'landscape')
            ->download('fichas-alumnos-'.now('America/Lima')->format('Y-m-d').'.pdf');
    }

    /**
     * Un alumno puede estar en más de un subgrupo: aparece en cada sección
     * que corresponda. El filtro de grupo o subgrupo limita esas secciones.
     */
    private function seccionesPorSubgrupo($hijos, array $filters)
    {
        $secciones = [];

        foreach ($hijos as $hijo) {
            $fila = FichasCompletasPdf::clinica($hijo);
            $inscripciones = $this->inscripcionesDelInforme($hijo, $filters);

            if ($inscripciones->isEmpty()) {
                $this->ubicarEnSeccion($secciones, 'sin', 'Sin subgrupo', '', $fila);

                continue;
            }

            foreach ($inscripciones as $inscripcion) {
                $grupo = trim((string) $inscripcion->grupo?->nombre);
                $subgrupo = trim((string) $inscripcion->subgrupo?->nombre);
                $clave = $inscripcion->subgrupo_id
                    ? 'sub-'.$inscripcion->subgrupo_id
                    : 'grupo-'.($inscripcion->grupo_id ?? 0).'-sin';
                $this->ubicarEnSeccion(
                    $secciones,
                    $clave,
                    $subgrupo !== '' ? $subgrupo : 'Sin subgrupo',
                    $grupo,
                    $fila
                );
            }
        }

        return collect($secciones)
            ->sortBy('orden')
            ->map(function (array $seccion) {
                $seccion['alumnos'] = collect($seccion['alumnos'])
                    ->sortBy('nombre', SORT_NATURAL | SORT_FLAG_CASE)
                    ->values()
                    ->all();
                unset($seccion['vistos'], $seccion['orden']);

                return $seccion;
            })
            ->values();
    }

    private function inscripcionesDelInforme(Hijo $hijo, array $filters)
    {
        return $hijo->inscripciones
            ->filter(function ($inscripcion) use ($filters) {
                if ($filters['grupo_id'] && (int) $inscripcion->grupo_id !== (int) $filters['grupo_id']) {
                    return false;
                }
                if ($filters['subgrupo_id'] && (int) $inscripcion->subgrupo_id !== (int) $filters['subgrupo_id']) {
                    return false;
                }

                return true;
            })
            ->unique(fn ($inscripcion) => ($inscripcion->subgrupo_id ?? 'sin').'-'.($inscripcion->grupo_id ?? 'sin'))
            ->values();
    }

    private function ubicarEnSeccion(array &$secciones, string $clave, string $titulo, string $grupo, array $fila): void
    {
        if (! isset($secciones[$clave])) {
            $secciones[$clave] = [
                'titulo' => $titulo,
                'grupo' => $grupo,
                'orden' => ($grupo === '' ? '1' : '0'.mb_strtolower($grupo))
                    .'|'.($titulo === 'Sin subgrupo' ? '1' : '0'.mb_strtolower($titulo)),
                'alumnos' => [],
                'vistos' => [],
            ];
        }

        if (isset($secciones[$clave]['vistos'][$fila['id']])) {
            return;
        }

        $secciones[$clave]['vistos'][$fila['id']] = true;
        $secciones[$clave]['alumnos'][] = $fila;
    }

    /**
     * Misma consulta para la tabla y el PDF, así el archivo no muestra
     * alumnos distintos a los que el administrador está viendo.
     */
    private function filteredHijosQuery(array $filters)
    {
        $query = Hijo::query();

        if ($filters['search']) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('nombres', 'like', "%{$search}%")
                    ->orWhere('doc_numero', 'like', "%{$search}%")
                    ->orWhere('celular', 'like', "%{$search}%")
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%");
                    })
                    ->orWhereHas('inscripciones.grupo', function ($grupoQuery) use ($search) {
                        $grupoQuery->where('nombre', 'like', "%{$search}%");
                    })
                    ->orWhereHas('inscripciones.subgrupo', function ($subgrupoQuery) use ($search) {
                        $subgrupoQuery->where('nombre', 'like', "%{$search}%");
                    });
            });
        }

        if ($filters['grupo_id'] || $filters['subgrupo_id']) {
            $query->whereHas('inscripciones', function ($inscripcion) use ($filters) {
                $inscripcion
                    ->when($filters['grupo_id'], fn ($q) => $q->where('grupo_id', $filters['grupo_id']))
                    ->when($filters['subgrupo_id'], fn ($q) => $q->where('subgrupo_id', $filters['subgrupo_id']));
            });
        }

        if ($filters['celular'] === 'si') {
            $query->whereNotNull('celular')->where('celular', '!=', '');
        } elseif ($filters['celular'] === 'no') {
            $query->where(fn ($q) => $q->whereNull('celular')->orWhere('celular', ''));
        }

        if ($filters['formularios']) {
            $this->whereFormulariosEstado($query, $filters['formularios']);
        }

        return $query;
    }

    /**
     * Los selects vacíos llegan como texto. Se normalizan antes de validar
     * para que "sin filtro" no se interprete como un id inválido.
     */
    private function allChildrenFilters(Request $request): array
    {
        foreach (['grupo_id', 'subgrupo_id', 'formularios', 'celular', 'search'] as $field) {
            if (! $request->filled($field)) {
                $request->merge([$field => null]);
            }
        }

        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'grupo_id' => ['nullable', 'integer', 'exists:grupos,id'],
            'subgrupo_id' => ['nullable', 'integer', 'exists:subgrupos,id'],
            'formularios' => ['nullable', Rule::in(['si', 'no'])],
            'celular' => ['nullable', Rule::in(['si', 'no'])],
        ]);

        return [
            'search' => $validated['search'] ?? '',
            'grupo_id' => $validated['grupo_id'] ?? '',
            'subgrupo_id' => $validated['subgrupo_id'] ?? '',
            'formularios' => $validated['formularios'] ?? '',
            'celular' => $validated['celular'] ?? '',
        ];
    }

    private function gruposParaFiltro()
    {
        return Grupo::query()
            ->with(['subgrupos' => fn ($query) => $query->orderBy('nombre')->select('id', 'grupo_id', 'nombre')])
            ->orderBy('nombre')
            ->get(['id', 'nombre']);
    }

    /**
     * "Sí" significa que cada formulario que el viaje exige ya fue completado.
     * Las fichas aplican si algún grupo las muestra. El equipaje aplica salvo que
     * todos los grupos del alumno sean full day.
     */
    private function whereFormulariosEstado($query, string $estado): void
    {
        $completos = function ($q) {
            $q->where(function ($fichas) {
                $fichas->whereDoesntHave('inscripciones.grupo', fn ($grupo) => $grupo->where('ver_fichas', true))
                    ->orWhere(function ($listas) {
                        $listas->whereHas('saludFicha', fn ($ficha) => $ficha->where('porcentaje_salud', '>=', 100))
                            ->whereHas('nutricionFicha', fn ($ficha) => $ficha->where('porcentaje_nutricion', '>=', 100));
                    });
            })->where(function ($equipaje) {
                $equipaje->whereHas('equipajes')
                    ->orWhere(fn ($q) => $this->whereEquipajeNoAplica($q));
            });
        };

        $estado === 'si'
            ? $query->where($completos)
            : $query->whereNot($completos);
    }

    private function whereEquipajeNoAplica($query): void
    {
        $query->whereHas('inscripciones')
            ->whereDoesntHave('inscripciones', function ($inscripcion) {
                $inscripcion->where(function ($row) {
                    $row->whereNull('grupo_id')
                        ->orWhereHas('grupo', function ($grupo) {
                            $grupo->whereNull('tipo_viaje')
                                ->orWhere('tipo_viaje', '!=', Grupo::TIPO_VIAJE_FULL_DAY);
                        });
                });
            });
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $users = null;

        // Si es admin, obtener todos los usuarios para el selector
        if (Auth::user()->is_admin) {
            $users = User::select('id', 'name', 'email')
                ->orderBy('name')
                ->get();
        }

        return Inertia::render('Hijos/Create', [
            'users' => $users,
        ]);
    }

    /**
     * Busca una pre-inscripción pendiente antes de revelar sus datos al padre.
     */
    public function buscarPreinscripcion(
        Request $request,
        VincularPreinscripcion $vincularPreinscripcion
    ) {
        $this->ensureParentUser();

        $validated = $this->validatePreinscripcionRequest($request);
        $credentials = $this->preinscripcionCredentials($validated);

        $participantes = $vincularPreinscripcion->matchingQuery($credentials)
            ->pendientes()
            ->with([
                'grupo:id,nombre',
                'paquete:id,nombre,destino',
            ])
            ->get();

        if ($participantes->count() === 1) {
            $participante = $participantes->first();

            return response()->json([
                'code' => 'found',
                'participante' => [
                    'id' => $participante->id,
                    'nombres' => $this->maskNames($participante->nombres),
                    'genero' => $participante->genero,
                    'grado' => $participante->grado,
                    'seccion' => $participante->seccion,
                    'grupo' => $participante->grupo?->nombre,
                    'viaje' => $participante->paquete?->nombre,
                    'destino' => $participante->paquete?->destino,
                ],
            ]);
        }

        // Varias coincidencias pendientes: no se revela cuál es la correcta.
        if ($participantes->count() > 1) {
            return response()->json([
                'code' => 'ambiguous',
                'message' => 'No se encuentran esos datos en el sistema. Comunícate con soporte para revisar que los datos existan en el sistema.',
            ], 404);
        }

        if ($vincularPreinscripcion->alreadyLinked($credentials)) {
            return $this->alreadyLinkedJsonResponse();
        }

        return response()->json([
            'code' => 'not_found',
            'message' => filled($credentials['fecha_nacimiento'])
                ? 'No se encontró al estudiante. Verifica que el número de documento y la fecha de nacimiento sean correctos.'
                : 'No se encontró al estudiante. Verifica el documento o ingresa la fecha de nacimiento si el viaje lo requiere.',
        ], 404);
    }

    /**
     * Convierte una pre-inscripción validada en hijo e inscripción del padre.
     */
    public function vincularPreinscripcion(
        Request $request,
        VincularPreinscripcion $vincularPreinscripcion
    ) {
        $this->ensureParentUser();

        $validated = $request->validate([
            'participante_id' => 'required|integer|exists:participantes,id',
            ...$this->preinscripcionValidationRules(),
        ]);

        $credentials = $this->preinscripcionCredentials($validated);

        if ($vincularPreinscripcion->alreadyLinked($credentials, $validated['participante_id'])) {
            return $this->alreadyLinkedJsonResponse();
        }

        try {
            $hijo = $vincularPreinscripcion->execute(
                (int) $validated['participante_id'],
                $credentials,
                Auth::user()
            );
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (\RuntimeException $exception) {
            if ($exception->getMessage() === 'already_linked') {
                return $this->alreadyLinkedJsonResponse();
            }

            throw $exception;
        } catch (\Throwable $exception) {
            logger()->error('No se pudo vincular la pre-inscripción.', [
                'participante_id' => $validated['participante_id'],
                'user_id' => Auth::id(),
                'error' => $exception->getMessage(),
            ]);

            return response()->json([
                'code' => 'link_failed',
                'message' => 'No se pudo completar la vinculación. Intenta nuevamente o contacta a soporte.',
            ], 500);
        }

        if ($hijo->user && (int) $hijo->user->rol === 1) {
            $this->notifyParentHijoLinked($hijo);
        }

        return response()->json([
            'message' => 'Hijo vinculado exitosamente.',
            'hijo' => $hijo,
        ], 201);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        if (! Auth::user()->is_admin) {
            throw ValidationException::withMessages([
                'hijo' => 'Los hijos deben vincularse desde una pre-inscripción registrada por el colegio.',
            ]);
        }

        $validated = $request->validate($this->operationalRules());

        try {
            $hijo = Hijo::create($validated);
            $hijo->load('user');

            if ($hijo->user && (int) $hijo->user->rol === 1) {
                $this->notifyParentHijoLinked($hijo);
            }

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'message' => 'Hijo registrado exitosamente.',
                    'hijo' => $hijo->load('user'),
                ], 201);
            }

            // Si es una petición de Inertia (como las de modales), responder con datos para el modal
            if ($request->header('X-Inertia')) {
                return back()->with([
                    'success' => 'Hijo registrado exitosamente.',
                    'hijo' => $hijo->load('user'),
                ]);
            }

            // Si es una petición normal, redireccionar como antes
            return Redirect::route('hijos.index')
                ->with('success', 'Hijo registrado exitosamente.')
                ->with('hijo', $hijo);
        } catch (\Exception $e) {
            if ($request->wantsJson() || $request->header('X-Inertia')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Error interno al crear el hijo: '.$e->getMessage(),
                ], 500);
            }

            return back()->withErrors(['error' => 'Error interno al crear el hijo: '.$e->getMessage()]);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show(Hijo $hijo)
    {
        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver este hijo.');
        }

        return Inertia::render('Hijos/Show', [
            'hijo' => $hijo->load([
                'user',
                'inscripciones.grupo.paquete',
                'saludFicha',
                'nutricionFicha',
            ]),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Hijo $hijo)
    {
        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar este hijo.');
        }

        $users = null;

        // Si es admin, obtener todos los usuarios para el selector
        if (Auth::user()->is_admin) {
            $users = User::select('id', 'name', 'email')
                ->orderBy('name')
                ->get();
        }

        return Inertia::render('Hijos/Edit', [
            'hijo' => $hijo,
            'users' => $users,
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Hijo $hijo)
    {
        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar este hijo.');
        }

        $validated = $request->validate($this->operationalRules($hijo));

        // Si no es admin, mantener el usuario actual
        if (! Auth::user()->is_admin) {
            $validated['user_id'] = $hijo->user_id;
        }

        $hijo->update($validated);

        // Si es una petición Inertia con preserveState, simplemente devolver back
        if ($request->header('X-Inertia')) {
            return back()->with('success', 'Hijo actualizado exitosamente.');
        }

        return Redirect::route('hijos.index')
            ->with('success', 'Hijo actualizado exitosamente.');
    }

    /**
     * Contrato del CRUD administrativo. Las preferencias y emergencias se
     * gestionan en el perfil del alumno, por eso no se sobrescriben aquí.
     */
    private function operationalRules(?Hijo $hijo = null): array
    {
        return [
            'user_id' => ['required', 'exists:users,id'],
            'nombres' => ['required', 'string', 'max:255'],
            'doc_tipo' => ['required', Rule::in(['DNI', 'carnet_extranjeria', 'pasaporte'])],
            'doc_numero' => [
                'required',
                'string',
                'max:20',
                Rule::unique('hijos', 'doc_numero')->ignore($hijo?->id),
            ],
            'fecha_nacimiento' => ['nullable', 'date', 'before:today'],
            'genero' => ['nullable', Rule::in(['masculino', 'femenino', 'otro'])],
            'pais_origen' => ['nullable', 'string', 'max:100'],
            'celular' => ['nullable', 'string', 'regex:/^[\d\s\+\-\(\)]+$/', 'max:20'],
            'grado' => ['nullable', 'string', 'max:100'],
            'seccion' => ['nullable', 'string', 'max:100'],
            'pasaporte' => ['nullable', 'string', 'max:50'],
        ];
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Hijo $hijo)
    {
        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para eliminar este hijo.');
        }

        try {
            DB::transaction(fn () => $hijo->delete());

            return Redirect::route('hijos.index')
                ->with('success', 'Hijo eliminado exitosamente.');
        } catch (\Throwable $exception) {
            return Redirect::route('hijos.index')
                ->with('error', 'No se pudo eliminar el hijo. Verifica dependencias relacionadas.');
        }
    }

    public function getHijoByDni($dni)
    {
        $hijo = Hijo::where('doc_numero', $dni)->first();

        if (! $hijo) {
            return response()->json(null, 404);
        }

        return response()->json($hijo);
    }

    /**
     * Delete a user (parent) and all their dependencies
     */
    public function destroyParent(User $user)
    {
        // Only admin can delete parents
        if (! Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para eliminar padres.');
        }

        // Prevent deleting admin users
        if ($user->is_admin) {
            return Redirect::route('hijos.index')
                ->with('error', 'No se puede eliminar un usuario administrador.');
        }

        // Prevent self-deletion
        if ($user->id === Auth::id()) {
            return Redirect::route('hijos.index')
                ->with('error', 'No puedes eliminarte a ti mismo.');
        }

        try {
            $user->delete(); // This will cascade delete all related data via the User model's booted method

            return Redirect::route('hijos.index')
                ->with('success', 'Padre y todas sus dependencias eliminados exitosamente.');
        } catch (\Exception $e) {
            return Redirect::route('hijos.index')
                ->with('error', 'Error al eliminar el padre: '.$e->getMessage());
        }
    }

    /**
     * Show the child profile with health and nutrition records
     */
    public function perfil($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver este perfil.');
        }

        // Cargar las fichas de salud y nutrición si existen
        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();
        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return Inertia::render('PerfilHijo', [
            'hijo' => $hijo,
            'saludFicha' => $saludFicha,
            'nutricionFicha' => $nutricionFicha,
        ]);
    }

    /**
     * Update child profile (basic information)
     */
    public function updatePerfil(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar este perfil.');
        }

        $validated = $request->validate([
            'nombres' => 'required|string|max:255',
            'doc_numero' => 'required|string|max:20|unique:hijos,doc_numero,'.$hijo->id,
            'fecha_nacimiento' => 'nullable|date|before:today',
            'foto' => 'nullable|string',
            'pasatiempos' => 'nullable|string',
            'deportes' => 'nullable|string',
            'plato_favorito' => 'nullable|string|max:255',
            'color_favorito' => 'nullable|string|max:100',
            'informacion_adicional' => 'nullable|string',
            'nums_emergencia' => 'nullable|array|max:2',
            'nums_emergencia.*' => 'nullable|string|max:20',
        ]);

        $hijo->update($validated);

        return Redirect::back()->with([
            'message' => 'Perfil actualizado exitosamente.',
            'hijo' => $hijo->fresh(),
        ]);
    }

    // ===========================================
    // HEALTH RECORD (Ficha de Salud) CRUD
    // ===========================================

    /**
     * Store or update health record
     */
    public function storeSaludFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $validated = $request->validate([
            'alergias' => 'nullable|string',
            'medicamentos' => 'nullable|string',
            'seguros' => 'nullable|string|max:255',
            'emergencia_contacto' => 'nullable|string|max:255',
            'emergencia_telefono' => 'nullable|string|max:20',
            'observaciones' => 'nullable|string',
        ]);

        $validated['hijo_id'] = $hijo->id;

        // Usar updateOrCreate para actualizar si existe o crear si no existe
        SaludFicha::updateOrCreate(
            ['hijo_id' => $hijo->id],
            $validated
        );

        return Redirect::back()->with('message', 'Ficha de salud guardada exitosamente.');
    }

    /**
     * Show health record
     */
    public function showSaludFicha($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver esta ficha.');
        }

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();

        return response()->json([
            'hijo' => $hijo,
            'saludFicha' => $saludFicha,
        ]);
    }

    /**
     * Update health record
     */
    public function updateSaludFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar esta ficha.');
        }

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->firstOrFail();

        $validated = $request->validate([
            'alergias' => 'nullable|string',
            'medicamentos' => 'nullable|string',
            'seguros' => 'nullable|string|max:255',
            'emergencia_contacto' => 'nullable|string|max:255',
            'emergencia_telefono' => 'nullable|string|max:20',
            'observaciones' => 'nullable|string',
        ]);

        $saludFicha->update($validated);

        return Redirect::back()->with('message', 'Ficha de salud actualizada exitosamente.');
    }

    /**
     * Delete health record
     */
    public function destroySaludFicha($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para eliminar esta ficha.');
        }

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();

        if ($saludFicha) {
            $saludFicha->delete();

            return Redirect::back()->with('message', 'Ficha de salud eliminada exitosamente.');
        }

        return Redirect::back()->with('error', 'No se encontró la ficha de salud.');
    }

    // ===========================================
    // NUTRITION RECORD (Ficha de Nutrición) CRUD
    // ===========================================

    /**
     * Store or update nutrition record
     */
    public function storeNutricionFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $validated = $request->validate([
            'peso' => 'nullable|numeric|min:0',
            'talla' => 'nullable|numeric|min:0',
            'restricciones' => 'nullable|string',
            'preferencias' => 'nullable|string',
            'alergias_alimentarias' => 'nullable|string',
            'intolerancias' => 'nullable|string',
            'otras_notas' => 'nullable|string',
        ]);

        $validated['hijo_id'] = $hijo->id;

        // Usar updateOrCreate para actualizar si existe o crear si no existe
        NutricionFicha::updateOrCreate(
            ['hijo_id' => $hijo->id],
            $validated
        );

        return Redirect::back()->with('message', 'Ficha nutricional guardada exitosamente.');
    }

    /**
     * Show nutrition record
     */
    public function showNutricionFicha($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver esta ficha.');
        }

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return response()->json([
            'hijo' => $hijo,
            'nutricionFicha' => $nutricionFicha,
        ]);
    }

    /**
     * Update nutrition record
     */
    public function updateNutricionFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar esta ficha.');
        }

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->firstOrFail();

        $validated = $request->validate([
            'peso' => 'nullable|numeric|min:0',
            'talla' => 'nullable|numeric|min:0',
            'restricciones' => 'nullable|string',
            'preferencias' => 'nullable|string',
            'alergias_alimentarias' => 'nullable|string',
            'intolerancias' => 'nullable|string',
            'otras_notas' => 'nullable|string',
        ]);

        $nutricionFicha->update($validated);

        return Redirect::back()->with('message', 'Ficha nutricional actualizada exitosamente.');
    }

    /**
     * Delete nutrition record
     */
    public function destroyNutricionFicha($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (! Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para eliminar esta ficha.');
        }

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        if ($nutricionFicha) {
            $nutricionFicha->delete();

            return Redirect::back()->with('message', 'Ficha nutricional eliminada exitosamente.');
        }

        return Redirect::back()->with('error', 'No se encontró la ficha nutricional.');
    }

    /**
     * Asignar o desasignar Fichas NFC a un hijo.
     */
    public function assignPulsera(
        Request $request,
        Hijo $hijo,
        AssignPulseraAlumno $assignPulseraAlumno
    ) {
        if (! Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para asignar pulseras NFC.');
        }

        $validated = $request->validate([
            'pulsera_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
        ]);

        $assignPulseraAlumno->toHijo(
            $hijo->id,
            isset($validated['pulsera_id']) ? (int) $validated['pulsera_id'] : null
        );

        return back()->with('success', 'Fichas NFC actualizada exitosamente.');
    }

    private function searchTerm(Request $request): ?string
    {
        $search = $request->input('search');

        return filled($search) ? $search : null;
    }

    private function hijosWithPulseraQuery(?string $search): \Closure
    {
        return function ($query) use ($search) {
            if ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where('nombres', 'like', "%{$search}%")
                        ->orWhere('doc_numero', 'like', "%{$search}%");
                });
            }

            $query->with('pulseraNfc:id,hijo_id,nombre,token,estado')
                ->orderBy('nombres');
        };
    }

    private function getPulserasDisponibles()
    {
        return PulseraNfc::query()
            ->where('tipo', PulseraNfc::TIPO_ALUMNO)
            ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
            ->whereNull('hijo_id')
            ->whereNull('participante_id')
            ->whereNull('equipaje_id')
            ->orderBy('nombre')
            ->orderBy('token')
            ->get(['id', 'nombre', 'token']);
    }

    private function preinscripcionValidationRules(): array
    {
        return [
            'doc_tipo' => 'required|in:DNI,carnet_extranjeria,pasaporte',
            'doc_numero' => 'required|string|max:20',
            'fecha_nacimiento' => 'nullable|date|before:today',
        ];
    }

    private function validatePreinscripcionRequest(Request $request): array
    {
        return $request->validate($this->preinscripcionValidationRules());
    }

    private function preinscripcionCredentials(array $validated): array
    {
        return [
            'doc_tipo' => $validated['doc_tipo'],
            'doc_numero' => trim($validated['doc_numero']),
            'fecha_nacimiento' => $validated['fecha_nacimiento'] ?? null,
        ];
    }

    private function alreadyLinkedJsonResponse()
    {
        return response()->json([
            'code' => 'already_linked',
            'message' => 'Este número de documento ya está asociado a una cuenta.',
        ], 409);
    }

    /**
     * Correo y WhatsApp al padre tras vincular; no bloquean la vinculación si fallan.
     */
    private function notifyParentHijoLinked(Hijo $hijo): void
    {
        $user = $hijo->user;

        if (! $user) {
            return;
        }

        if (! empty($user->email)) {
            try {
                SendHijoRegistradoEmailJob::dispatch($hijo);
            } catch (\Throwable $exception) {
                logger()->warning('No se pudo encolar el correo de vinculación de hijo.', [
                    'hijo_id' => $hijo->id,
                    'user_id' => $user->id,
                    'email' => $user->email,
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        if (! empty($user->phone)) {
            try {
                SendHijoVinculacionWhatsAppJob::dispatch($user, $hijo->nombres);
            } catch (\Throwable $exception) {
                logger()->warning('No se pudo encolar WhatsApp de vinculación de hijo.', [
                    'hijo_id' => $hijo->id,
                    'user_id' => $user->id,
                    'phone' => $user->phone,
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }

    private function ensureParentUser(): void
    {
        if (Auth::user()->is_admin || (int) Auth::user()->rol !== 1) {
            abort(403, 'Solo los padres o apoderados pueden vincular pre-inscripciones.');
        }
    }

    private function maskNames(string $names): string
    {
        return collect(preg_split('/\s+/', trim($names)))
            ->filter()
            ->map(fn (string $name) => mb_substr($name, 0, 4).'*****')
            ->implode(' ');
    }
}
