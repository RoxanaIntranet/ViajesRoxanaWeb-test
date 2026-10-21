<?php

namespace App\Http\Controllers;

use App\Models\Hijo;
use App\Models\Geolocalizacion;
use App\Models\Trazabilidad;
use App\Services\GeolocalizacionRedisService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HijoLocationController extends Controller
{
    public function getCheckpoints(Request $request, Hijo $hijo): JsonResponse
    {
        abort_unless(auth()->user()?->canManageHijoEquipaje($hijo), 403);
        $validated = $request->validate(['grupo_id' => 'nullable|integer']);
        $enrollment = isset($validated['grupo_id'])
            ? $hijo->inscripciones()->where('grupo_id', $validated['grupo_id'])->with('grupo')->first()
            : null;
        // La página puede seguir abierta después de cambiar la inscripción de grupo.
        $enrollment ??= $hijo->inscripciones()->whereHas('grupo', fn ($query) => $query
            ->whereDate('fecha_inicio', '<=', today())->whereDate('fecha_fin', '>=', today()))
            ->with('grupo')->first();
        $enrollment ??= $hijo->inscripciones()->with('grupo')->latest('id')->first();
        abort_unless($enrollment, 404);
        $group = $enrollment->grupo;
        $points = Trazabilidad::where('hijo_id', $hijo->id)->where('grupo_id', $group->id)->with('subgrupo.tc:id,name')
            ->when($group->fecha_inicio, fn ($query) => $query->where('created_at', '>=', Carbon::parse($group->fecha_inicio)->startOfDay()))
            ->when($group->fecha_fin, fn ($query) => $query->where('created_at', '<=', Carbon::parse($group->fecha_fin)->endOfDay()))
            ->where('created_at', '<=', now())->orderByDesc('created_at')->orderByDesc('id')->get();
        return response()->json(['group' => $group, 'checkpoints' => $points->map(fn ($point) => [
            'id' => $point->id, 'description' => $point->descripcion,
            'timestamp' => $point->created_at->toISOString(), 'simulated' => $point->simulado,
            'verified_by' => $point->subgrupo?->tc?->name
                ?? ($point->simulado && $group->codigo === 'demo-angelito-20261020' ? 'Carlos Ramírez' : null),
        ])]);
    }

    public function exportCheckpoints(Request $request, Hijo $hijo)
    {
        $data = $this->getCheckpoints($request, $hijo)->getData(true);
        abort_unless(!empty($data['group']['fecha_fin']) && Carbon::parse($data['group']['fecha_fin'])->endOfDay()->isPast(), 403, 'El reporte estará disponible al finalizar el viaje.');
        $data['checkpoints'] = array_reverse($data['checkpoints']);
        return \Barryvdh\DomPDF\Facade\Pdf::loadView('seguimiento.pdf', [
            'hijo' => $hijo, 'group' => $data['group'], 'points' => $data['checkpoints'],
        ])->setPaper('a4')->download('seguimiento-'.$hijo->id.'.pdf');
    }

    /**
     * Obtiene la última ubicación conocida de un hijo específico
     */
    public function getLastLocation(Hijo $hijo): JsonResponse
    {
        $user = auth()->user();

        // Padre del alumno o TC del subgrupo (mismo criterio que el módulo de equipaje).
        if (!$user || !$user->canManageHijoEquipaje($hijo)) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permisos para ver la ubicación de este hijo'
            ], 403);
        }

        try {
            // El parte del coordinador es la fuente del modal "Ver ubicación".
            // Redis solo se usa si aún no hubo primer envío de trazabilidad.
            $trazabilidad = Trazabilidad::where('hijo_id', $hijo->id)
                ->with(['paquete:id,nombre,destino'])
                ->orderBy('created_at', 'desc')
                ->first();

            if ($this->hasCoordinates($trazabilidad?->latitud, $trazabilidad?->longitud)) {
                return response()->json([
                    'success' => true,
                    'location' => $this->formatLocationPayload(
                        (float) $trazabilidad->latitud,
                        (float) $trazabilidad->longitud,
                        $trazabilidad->descripcion,
                        $trazabilidad->created_at
                    ),
                    'hijo' => $this->hijoPayload($hijo),
                    'paquete' => $this->paquetePayload($trazabilidad->paquete),
                ]);
            }

            $redisLocation = $this->redisLocationOrNull($hijo->id);
            if ($redisLocation && $this->hasCoordinates($redisLocation['latitud'] ?? null, $redisLocation['longitud'] ?? null)) {
                return response()->json([
                    'success' => true,
                    'location' => $this->formatLocationPayload(
                        (float) $redisLocation['latitud'],
                        (float) $redisLocation['longitud'],
                        $trazabilidad?->descripcion,
                        Carbon::parse($redisLocation['timestamp'] ?? now())
                    ),
                    'hijo' => $this->hijoPayload($hijo),
                    'paquete' => $this->paquetePayload($trazabilidad?->paquete),
                ]);
            }

            // Sin primer envío: 200 controlado. Un 404/500 se veía como error alarmante en el modal.
            return $this->emptyLocationResponse($hijo);
        } catch (\Throwable $e) {
            \Log::error('Error obteniendo ubicación del hijo: ' . $e->getMessage());

            return $this->emptyLocationResponse($hijo);
        }
    }

    private function emptyLocationResponse(Hijo $hijo): JsonResponse
    {
        return response()->json([
            'success' => true,
            'location' => null,
            'message' => 'Ubicación aún no registrada',
            'hijo' => [
                'id' => $hijo->id,
                'nombres' => $hijo->nombres,
            ],
        ]);
    }

    private function redisLocationOrNull(int $hijoId): ?array
    {
        try {
            return app(GeolocalizacionRedisService::class)->getLocation($hijoId);
        } catch (\Throwable $e) {
            \Log::error('Error obteniendo ubicación Redis del hijo: ' . $e->getMessage());

            return null;
        }
    }

    private function hasCoordinates(mixed $latitud, mixed $longitud): bool
    {
        return $latitud !== null && $latitud !== '' && $longitud !== null && $longitud !== '';
    }

    private function formatLocationPayload(float $latitud, float $longitud, ?string $descripcion, $timestamp): array
    {
        $time = $timestamp instanceof Carbon ? $timestamp : Carbon::parse($timestamp);

        return [
            'latitude' => $latitud,
            'longitude' => $longitud,
            'descripcion' => $descripcion,
            'timestamp' => $time->toISOString(),
            'formatted_time' => $time->format('Y-m-d H:i:s'),
            'minutes_ago' => $time->diffInMinutes(now()),
            'human_time' => $time->diffForHumans(),
        ];
    }

    private function hijoPayload(Hijo $hijo): array
    {
        return [
            'id' => $hijo->id,
            'nombres' => $hijo->nombres,
            'doc_tipo' => $hijo->doc_tipo,
            'doc_numero' => $hijo->doc_numero,
        ];
    }

    private function paquetePayload($paquete): ?array
    {
        if (!$paquete) {
            return null;
        }

        return [
            'id' => $paquete->id,
            'nombre' => $paquete->nombre,
            'destino' => $paquete->destino,
        ];
    }

    /**
     * Obtiene el historial de ubicaciones de un hijo
     */
    public function getLocationHistory(Request $request, Hijo $hijo): JsonResponse
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permisos para ver el historial de este hijo'
            ], 403);
        }

        $request->validate([
            'limit' => 'nullable|integer|min:1|max:100',
            'hours' => 'nullable|integer|min:1|max:168' // máximo 1 semana
        ]);

        try {
            $limit = $request->get('limit', 20);
            $hours = $request->get('hours', 24);

            $query = Geolocalizacion::where('hijo_id', $hijo->id)
                ->with(['paquete:id,nombre,destino'])
                ->where('created_at', '>=', now()->subHours($hours))
                ->orderBy('created_at', 'desc')
                ->limit($limit);

            $locations = $query->get();

            $locationData = $locations->map(function ($location) {
                return [
                    'id' => $location->id,
                    'latitude' => (float) $location->latitud,
                    'longitude' => (float) $location->longitud,
                    'timestamp' => $location->created_at->toISOString(),
                    'formatted_time' => $location->created_at->format('H:i:s'),
                    'minutes_ago' => $location->created_at->diffInMinutes(now()),
                    'human_time' => $location->created_at->diffForHumans(),
                    'paquete_nombre' => $location->paquete?->nombre
                ];
            });

            return response()->json([
                'success' => true,
                'locations' => $locationData,
                'total' => $locations->count(),
                'hijo' => [
                    'id' => $hijo->id,
                    'nombres' => $hijo->nombres
                ],
                'filters' => [
                    'limit' => $limit,
                    'hours' => $hours,
                    'from' => now()->subHours($hours)->format('Y-m-d H:i:s'),
                    'to' => now()->format('Y-m-d H:i:s')
                ]
            ]);

        } catch (\Exception $e) {
            \Log::error('Error obteniendo historial de ubicación: ' . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'message' => 'Error interno del servidor al obtener el historial'
            ], 500);
        }
    }

    /**
     * Obtiene estadísticas de ubicación del hijo
     */
    public function getLocationStats(Hijo $hijo): JsonResponse
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permisos para ver las estadísticas de este hijo'
            ], 403);
        }

        try {
            $today = now()->startOfDay();
            $thisWeek = now()->startOfWeek();
            $thisMonth = now()->startOfMonth();

            $stats = [
                'total_locations' => Geolocalizacion::where('hijo_id', $hijo->id)->count(),
                'today' => Geolocalizacion::where('hijo_id', $hijo->id)
                    ->where('created_at', '>=', $today)->count(),
                'this_week' => Geolocalizacion::where('hijo_id', $hijo->id)
                    ->where('created_at', '>=', $thisWeek)->count(),
                'this_month' => Geolocalizacion::where('hijo_id', $hijo->id)
                    ->where('created_at', '>=', $thisMonth)->count(),
            ];

            // Última y primera ubicación
            $lastLocation = Geolocalizacion::where('hijo_id', $hijo->id)
                ->orderBy('created_at', 'desc')->first();
            
            $firstLocation = Geolocalizacion::where('hijo_id', $hijo->id)
                ->orderBy('created_at', 'asc')->first();

            $stats['last_seen'] = $lastLocation ? [
                'timestamp' => $lastLocation->created_at->toISOString(),
                'human_time' => $lastLocation->created_at->diffForHumans()
            ] : null;

            $stats['first_seen'] = $firstLocation ? [
                'timestamp' => $firstLocation->created_at->toISOString(),
                'human_time' => $firstLocation->created_at->diffForHumans()
            ] : null;

            // Paquetes activos
            $activePaquetes = Geolocalizacion::where('hijo_id', $hijo->id)
                ->with('paquete:id,nombre')
                ->select('paquete_id')
                ->distinct()
                ->get()
                ->pluck('paquete')
                ->filter()
                ->values();

            $stats['active_packages'] = $activePaquetes->map(function ($paquete) {
                return [
                    'id' => $paquete->id,
                    'nombre' => $paquete->nombre
                ];
            });

            return response()->json([
                'success' => true,
                'stats' => $stats,
                'hijo' => [
                    'id' => $hijo->id,
                    'nombres' => $hijo->nombres
                ]
            ]);

        } catch (\Exception $e) {
            \Log::error('Error obteniendo estadísticas de ubicación: ' . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'message' => 'Error interno del servidor al obtener estadísticas'
            ], 500);
        }
    }

    /**
     * Simula actualización de ubicación para pruebas
     * (En producción esto vendría de un dispositivo GPS real)
     */
    public function simulateLocationUpdate(Request $request, Hijo $hijo): JsonResponse
    {
        // Endpoint de prueba: un padre no debe poder escribir GPS en producción.
        if (!auth()->user()?->is_admin) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permisos para actualizar la ubicación de este hijo'
            ], 403);
        }

        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            return response()->json([
                'success' => false,
                'message' => 'No tienes permisos para actualizar la ubicación de este hijo'
            ], 403);
        }

        $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'paquete_id' => 'nullable|exists:paquetes,id'
        ]);

        try {
            // Obtener paquete activo si no se especifica
            $paqueteId = $request->paquete_id;
            if (!$paqueteId) {
                $lastLocation = Geolocalizacion::where('hijo_id', $hijo->id)
                    ->orderBy('created_at', 'desc')
                    ->first();
                $paqueteId = $lastLocation?->paquete_id ?? 1;
            }

            $location = Geolocalizacion::create([
                'hijo_id' => $hijo->id,
                'paquete_id' => $paqueteId,
                'latitud' => $request->latitude,
                'longitud' => $request->longitude
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Ubicación actualizada correctamente',
                'location' => [
                    'id' => $location->id,
                    'latitude' => (float) $location->latitud,
                    'longitude' => (float) $location->longitud,
                    'timestamp' => $location->created_at->toISOString()
                ]
            ]);

        } catch (\Exception $e) {
            \Log::error('Error simulando actualización de ubicación: ' . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'message' => 'Error interno del servidor al actualizar la ubicación'
            ], 500);
        }
    }
}
