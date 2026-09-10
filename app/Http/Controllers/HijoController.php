<?php

namespace App\Http\Controllers;

use App\Jobs\SendHijoRegistradoEmailJob;
use App\Jobs\SendHijoVinculacionWhatsAppJob;
use App\Models\Hijo;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Participante;
use App\Models\User;
use App\Models\SaludFicha;
use App\Models\NutricionFicha;
use App\Models\PulseraNfc;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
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
        if (!Auth::user()->is_admin) {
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
                    ->orWhereHas('hijos', function ($hijoQuery) use ($search) {
                        $hijoQuery->where('nombres', 'like', "%{$search}%")
                            ->orWhere('doc_numero', 'like', "%{$search}%");
                    });
            });
        }

        return Inertia::render('Hijos/Index', [
            'users' => ['data' => $query->orderBy('name')->get()],
            'filters' => $request->only(['search']),
            'isAdmin' => true,
            'pulserasDisponibles' => $this->getPulserasDisponibles(),
        ]);
    }

    /**
     * Lista todos los hijos (pulseras NFC y datos de contacto).
     */
    public function allChildren(Request $request)
    {
        // Only admin can access this view
        if (!Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para acceder a esta vista.');
        }

        $query = Hijo::with(['user', 'pulseraNfc:id,hijo_id,nombre,token,estado']);

        if ($search = $this->searchTerm($request)) {
            $query->where(function ($q) use ($search) {
                $q->where('nombres', 'like', "%{$search}%")
                    ->orWhere('doc_numero', 'like', "%{$search}%")
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        $hijos = $query->orderBy('nombres')->get();

        return Inertia::render('Hijos/AllChildren', [
            'hijos' => $hijos,
            'filters' => $request->only(['search']),
            'isAdmin' => true,
            'pulserasDisponibles' => $this->getPulserasDisponibles(),
        ]);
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
            'users' => $users
        ]);
    }

    /**
     * Busca una pre-inscripción pendiente antes de revelar sus datos al padre.
     */
    public function buscarPreinscripcion(Request $request)
    {
        $this->ensureParentUser();

        $validated = $this->validatePreinscripcionRequest($request);
        $credentials = $this->preinscripcionCredentials($validated);

        $participantes = $this->preinscripcionQuery($credentials)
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

        if ($this->preinscripcionAlreadyLinked($credentials)) {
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
    public function vincularPreinscripcion(Request $request)
    {
        $this->ensureParentUser();

        $validated = $request->validate([
            'participante_id' => 'required|integer|exists:participantes,id',
            ...$this->preinscripcionValidationRules(),
        ]);

        $credentials = $this->preinscripcionCredentials($validated);

        if ($this->preinscripcionAlreadyLinked($credentials, $validated['participante_id'])) {
            return $this->alreadyLinkedJsonResponse();
        }

        try {
            $hijo = DB::transaction(function () use ($validated, $credentials) {
                // El bloqueo evita que dos padres vinculen al mismo participante al mismo tiempo.
                $participante = $this->preinscripcionQuery($credentials)
                    ->lockForUpdate()
                    ->whereKey($validated['participante_id'])
                    ->pendientes()
                    ->first();

                if (!$participante) {
                    if ($this->preinscripcionAlreadyLinked($credentials, $validated['participante_id'])) {
                        throw new \RuntimeException('already_linked');
                    }

                    throw ValidationException::withMessages([
                        'participante_id' => 'Esta pre-inscripción ya no está disponible para vincular.',
                    ]);
                }

                $hijo = Hijo::create([
                    'user_id' => Auth::id(),
                    ...$participante->datosParaHijo($credentials['fecha_nacimiento']),
                ]);

                $inscripcion = Inscripcion::create([
                    'hijo_id' => $hijo->id,
                    'paquete_id' => $participante->paquete_id,
                    'grupo_id' => $participante->grupo_id,
                    'usuario_id' => Auth::id(),
                ]);

                $participanteUpdates = [
                    'estado' => Participante::ESTADO_VINCULADO,
                    'hijo_id' => $hijo->id,
                    'usuario_id' => Auth::id(),
                    'inscripcion_id' => $inscripcion->id,
                    'vinculado_at' => now(),
                ];

                // Si el colegio no cargó la fecha, se completa con la que indicó el padre.
                if (!$participante->fecha_nacimiento && filled($credentials['fecha_nacimiento'])) {
                    $participanteUpdates['fecha_nacimiento'] = $credentials['fecha_nacimiento'];
                }

                $participante->update($participanteUpdates);

                return $hijo->load('user');
            });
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
        if (!Auth::user()->is_admin) {
            throw ValidationException::withMessages([
                'hijo' => 'Los hijos deben vincularse desde una pre-inscripción registrada por el colegio.',
            ]);
        }

        $validationRules = [
            'nombres' => 'required|string|max:255',
            'doc_tipo' => 'required|in:DNI,carnet_extranjeria,pasaporte',
            'doc_numero' => 'required|string|max:20|unique:hijos,doc_numero',
            'nums_emergencia' => 'nullable|array|max:5',
            'nums_emergencia.*' => 'nullable|string|max:20',
            'fecha_nacimiento' => 'nullable|date|before:today',
            'foto' => 'nullable|string',
            'pasatiempos' => 'nullable|string',
            'deportes' => 'nullable|string',
            'plato_favorito' => 'nullable|string|max:255',
            'color_favorito' => 'nullable|string|max:100',
            'informacion_adicional' => 'nullable|string',
            'codigo_grupo' => 'nullable|string|exists:grupos,codigo'
        ];

        $requestData = $request->all();

        if (Auth::user()->is_admin && empty($requestData['user_id'])) {
            $requestData['user_id'] = Auth::id();
        }

        $request->merge($requestData);

        if (Auth::user()->is_admin) {
            $validationRules['user_id'] = 'required|exists:users,id';
        } else {
            $validationRules['user_id'] = 'sometimes|nullable|exists:users,id';
        }

        $validated = $request->validate($validationRules);

        if (!Auth::user()->is_admin) {
            $validated['user_id'] = Auth::id();
        }

        try {
            $codigoGrupo = $validated['codigo_grupo'] ?? null;
            unset($validated['codigo_grupo']);

            $hijo = Hijo::create($validated);
            $hijo->load('user');
            
            if (!empty($codigoGrupo)) {
                $grupo = Grupo::where('codigo', $codigoGrupo)->first();

                if ($grupo) {
                    Inscripcion::create([
                        'hijo_id' => $hijo->id,
                        'paquete_id' => $grupo->paquete_id,
                        'grupo_id' => $grupo->id,
                        'usuario_id' => $hijo->user_id,
                    ]);
                }
            }

            if ($hijo->user && (int) $hijo->user->rol === 1) {
                $this->notifyParentHijoLinked($hijo);
            }

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'message' => 'Hijo registrado exitosamente.',
                    'hijo' => $hijo->load('user')
                ], 201);
            }

            // Si es una petición de Inertia (como las de modales), responder con datos para el modal
            if ($request->header('X-Inertia')) {
                return back()->with([
                    'success' => 'Hijo registrado exitosamente.',
                    'hijo' => $hijo->load('user')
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
                    'message' => 'Error interno al crear el hijo: ' . $e->getMessage()
                ], 500);
            }

            return back()->withErrors(['error' => 'Error interno al crear el hijo: ' . $e->getMessage()]);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show(Hijo $hijo)
    {
        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver este hijo.');
        }
        
        return Inertia::render('Hijos/Show', [
            'hijo' => $hijo->load([
                'user',
                'inscripciones.grupo.paquete',
                'saludFicha',
                'nutricionFicha',
            ])
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Hijo $hijo)
    {
        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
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
            'users' => $users
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Hijo $hijo)
    {
        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar este hijo.');
        }

        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
            'nombres' => 'required|string|max:255',
            'doc_numero' => 'required|string|max:20|unique:hijos,doc_numero,' . $hijo->id,
            'nums_emergencia' => 'nullable|array|max:5',
            'nums_emergencia.*' => 'nullable|string|max:20',
            'fecha_nacimiento' => 'nullable|date|before:today',
        ]);

        // El tipo de documento no se puede cambiar, mantener el actual
        $validated['doc_tipo'] = $hijo->doc_tipo;

        // Si no es admin, mantener el usuario actual
        if (!Auth::user()->is_admin) {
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
     * Remove the specified resource from storage.
     */
    public function destroy(Hijo $hijo)
    {
        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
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

        if (!$hijo) {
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
        if (!Auth::user()->is_admin) {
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
                          ->with('error', 'Error al eliminar el padre: ' . $e->getMessage());
        }
    }

    /**
     * Show the child profile with health and nutrition records
     */
    public function perfil($docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver este perfil.');
        }

        // Cargar las fichas de salud y nutrición si existen
        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();
        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return Inertia::render('PerfilHijo', [
            'hijo' => $hijo,
            'saludFicha' => $saludFicha,
            'nutricionFicha' => $nutricionFicha
        ]);
    }

    /**
     * Update child profile (basic information)
     */
    public function updatePerfil(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar este perfil.');
        }

        $validated = $request->validate([
            'nombres' => 'required|string|max:255',
            'doc_numero' => 'required|string|max:20|unique:hijos,doc_numero,' . $hijo->id,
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
            'hijo' => $hijo->fresh()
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $validated = $request->validate([
            'alergias' => 'nullable|string',
            'medicamentos' => 'nullable|string',
            'seguros' => 'nullable|string|max:255',
            'emergencia_contacto' => 'nullable|string|max:255',
            'emergencia_telefono' => 'nullable|string|max:20',
            'observaciones' => 'nullable|string'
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver esta ficha.');
        }

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();

        return response()->json([
            'hijo' => $hijo,
            'saludFicha' => $saludFicha
        ]);
    }

    /**
     * Update health record
     */
    public function updateSaludFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para editar esta ficha.');
        }

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->firstOrFail();

        $validated = $request->validate([
            'alergias' => 'nullable|string',
            'medicamentos' => 'nullable|string',
            'seguros' => 'nullable|string|max:255',
            'emergencia_contacto' => 'nullable|string|max:255',
            'emergencia_telefono' => 'nullable|string|max:20',
            'observaciones' => 'nullable|string'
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $validated = $request->validate([
            'peso' => 'nullable|numeric|min:0',
            'talla' => 'nullable|numeric|min:0',
            'restricciones' => 'nullable|string',
            'preferencias' => 'nullable|string',
            'alergias_alimentarias' => 'nullable|string',
            'intolerancias' => 'nullable|string',
            'otras_notas' => 'nullable|string'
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
            abort(403, 'No tienes permisos para ver esta ficha.');
        }

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return response()->json([
            'hijo' => $hijo,
            'nutricionFicha' => $nutricionFicha
        ]);
    }

    /**
     * Update nutrition record
     */
    public function updateNutricionFicha(Request $request, $docNumero)
    {
        $hijo = Hijo::where('doc_numero', $docNumero)->firstOrFail();

        // Verificar permisos
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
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
            'otras_notas' => 'nullable|string'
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
        if (!Auth::user()->is_admin && $hijo->user_id !== Auth::id()) {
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
    public function assignPulsera(Request $request, Hijo $hijo)
    {
        if (!Auth::user()->is_admin) {
            abort(403, 'No tienes permisos para asignar pulseras NFC.');
        }

        $validated = $request->validate([
            'pulsera_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
        ]);

        DB::transaction(function () use ($hijo, $validated) {
            // Liberar la pulsera actual del hijo, si tiene una.
            PulseraNfc::where('hijo_id', $hijo->id)->update([
                'hijo_id' => null,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
            ]);

            if (!empty($validated['pulsera_id'])) {
                $pulsera = PulseraNfc::findOrFail($validated['pulsera_id']);

                if (
                    $pulsera->estado !== PulseraNfc::ESTADO_DISPONIBLE
                    && $pulsera->hijo_id !== $hijo->id
                ) {
                    throw ValidationException::withMessages([
                        'pulsera_id' => 'La pulsera seleccionada no está disponible.',
                    ]);
                }

                $pulsera->update([
                    'hijo_id' => $hijo->id,
                    'estado' => PulseraNfc::ESTADO_ASIGNADA,
                ]);
            }
        });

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
            ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
            ->whereNull('hijo_id')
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

    private function preinscripcionQuery(array $credentials)
    {
        return $this->constrainParticipanteByCredentials(Participante::query(), $credentials);
    }

    /**
     * Documento + fecha. Si el padrón no tiene fecha, igual coincide con la que envía el padre.
     * Sin fecha del padre: solo grupos full day (no exigen esa validación).
     */
    private function constrainParticipanteByCredentials($query, array $credentials)
    {
        $query
            ->where('doc_tipo', $credentials['doc_tipo'])
            ->where('doc_numero', $credentials['doc_numero']);

        if (filled($credentials['fecha_nacimiento'])) {
            return $query->where(function ($fechaQuery) use ($credentials) {
                $fechaQuery
                    ->whereDate('fecha_nacimiento', $credentials['fecha_nacimiento'])
                    ->orWhereNull('fecha_nacimiento');
            });
        }

        return $query->whereHas(
            'grupo',
            fn ($grupoQuery) => $grupoQuery->where('tipo_viaje', Grupo::TIPO_VIAJE_FULL_DAY)
        );
    }

    private function preinscripcionAlreadyLinked(array $credentials, ?int $participanteId = null): bool
    {
        $participanteVinculado = $this->constrainParticipanteByCredentials(
            Participante::query(),
            $credentials
        )
            ->vinculados()
            ->when($participanteId, fn ($query) => $query->whereKey($participanteId))
            ->exists();

        $hijoVinculado = Hijo::query()
            ->where('doc_tipo', $credentials['doc_tipo'])
            ->where('doc_numero', $credentials['doc_numero'])
            ->when(
                filled($credentials['fecha_nacimiento']),
                fn ($query) => $query->where(function ($fechaQuery) use ($credentials) {
                    $fechaQuery
                        ->whereDate('fecha_nacimiento', $credentials['fecha_nacimiento'])
                        ->orWhereNull('fecha_nacimiento');
                })
            )
            ->exists();

        return $participanteVinculado || $hijoVinculado;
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

        if (!$user) {
            return;
        }

        if (!empty($user->email)) {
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

        if (!empty($user->phone)) {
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
            ->map(fn (string $name) => mb_substr($name, 0, 4) . '*****')
            ->implode(' ');
    }
}