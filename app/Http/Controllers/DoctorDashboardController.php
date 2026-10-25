<?php

namespace App\Http\Controllers;

use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DoctorDashboardController extends Controller
{
    public function index()
    {
        $grupos = Grupo::with('paquete')
            ->withCount('inscripciones')
            ->where('doctor_id', auth()->id())
            ->where('activo', true)
            ->orderBy('fecha_inicio')
            ->get();

        $gruposAsignados = $grupos->map(function ($grupo) {
            $estado = $this->calcularEstado($grupo->fecha_inicio, $grupo->fecha_fin);

            return [
                'id' => $grupo->id,
                'nombre' => $grupo->nombre,
                'fecha_inicio' => $grupo->fecha_inicio,
                'fecha_fin' => $grupo->fecha_fin,
                'capacidad' => $grupo->capacidad,
                'inscripciones_count' => $grupo->inscripciones_count,
                'status' => $estado,
                'paquete' => [
                    'id' => $grupo->paquete->id,
                    'nombre' => $grupo->paquete->nombre,
                    'destino' => $grupo->paquete->destino,
                    'descripcion' => $grupo->paquete->descripcion,
                    'imagen_url' => $grupo->paquete->imagen_url,
                ],
            ];
        });

        return Inertia::render('DoctorDashboard', [
            'grupos' => $gruposAsignados,
            'totales' => [
                'grupos' => $gruposAsignados->count(),
                'en_curso' => $gruposAsignados->where('status', 'en_curso')->count(),
                'proximos' => $gruposAsignados->where('status', 'proximo')->count(),
                'finalizados' => $gruposAsignados->where('status', 'finalizado')->count(),
                'inscritos' => $gruposAsignados->sum('inscripciones_count'),
            ],
        ]);
    }

    public function show(Request $request, Grupo $grupo)
    {
        abort_unless((int) $grupo->doctor_id === auth()->id(), 403);

        $grupo->load(['paquete', 'subgrupos']);

        $inscripcionesQuery = $grupo->inscripciones()->with([
            'hijo' => function ($query) {
                $query->select('id', 'nombres', 'porcentaje_perfil')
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
            'user:id,name',
            'subgrupo',
        ]);

        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $inscripcionesQuery->where(function ($q) use ($search) {
                $q->whereHas('hijo', function ($hq) use ($search) {
                    $hq->where('nombres', 'like', "%{$search}%");
                })
                ->orWhereHas('user', function ($uq) use ($search) {
                    $uq->where('name', 'like', "%{$search}%");
                });
            });
        }

        $inscripciones = $inscripcionesQuery->orderBy('created_at', 'desc')->paginate(10);

        return Inertia::render('Grupos/Show', [
            'grupo' => $grupo,
            'inscripciones' => $inscripciones,
            'filters' => $request->only(['search']),
            'showRoute' => 'dashboard-doctor.grupo.show',
            'backRoute' => 'dashboard-doctor',
            'backLabel' => 'Volver al dashboard',
            'hijoShowRoute' => 'dashboard-doctor.grupo.hijo.show',
        ]);
    }

    public function showHijo(Grupo $grupo, Hijo $hijo)
    {
        abort_unless((int) $grupo->doctor_id === auth()->id(), 403);

        $inscrito = $grupo->inscripciones()->where('hijo_id', $hijo->id)->exists();
        abort_unless($inscrito, 404);

        $hijo->load(['user', 'saludFicha', 'nutricionFicha']);

        return Inertia::render('Hijos/Show', [
            'hijo' => $hijo,
            'viewMode' => 'doctor',
            'backRoute' => 'dashboard-doctor.grupo.show',
            'backRouteParams' => ['grupo' => $grupo->id],
            'backLabel' => 'Volver al grupo',
        ]);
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