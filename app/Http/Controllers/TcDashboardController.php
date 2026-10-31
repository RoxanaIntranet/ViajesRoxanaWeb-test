<?php

namespace App\Http\Controllers;

use App\Models\Equipaje;
use App\Models\NfcAvisoSubgrupo;
use App\Models\Subgrupo;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TcDashboardController extends Controller
{
    public function index()
    {
        $subgrupos = Subgrupo::with(['grupo.paquete'])
            ->withCount('inscripciones')
            ->where('tc_id', auth()->id())
            ->where('activo', true)
            ->whereHas('grupo', fn ($q) => $q->where('activo', true))
            ->get()
            ->sortBy(fn ($subgrupo) => $subgrupo->grupo->fecha_inicio)
            ->values();

        $subgruposAsignados = $subgrupos->map(function ($subgrupo) {
            $grupo = $subgrupo->grupo;
            $estado = $this->calcularEstado($grupo->fecha_inicio, $grupo->fecha_fin);

            return [
                'id' => $subgrupo->id,
                'nombre' => $subgrupo->nombre,
                'grupo_nombre' => $grupo->nombre,
                'fecha_inicio' => $grupo->fecha_inicio,
                'fecha_fin' => $grupo->fecha_fin,
                'capacidad_maxima' => $subgrupo->capacidad_maxima,
                'inscripciones_count' => $subgrupo->inscripciones_count,
                'status' => $estado,
                'paquete' => [
                    'id' => $grupo->paquete->id,
                    'nombre' => $grupo->paquete->nombre,
                    'destino' => $grupo->paquete->destino,
                    'descripcion' => $grupo->paquete->descripcion,
                ],
            ];
        });

        $avisos = NfcAvisoSubgrupo::query()
            ->with(['itinerario:id,hora,mensaje', 'subgrupo:id,nombre'])
            ->whereIn('subgrupo_id', $subgrupos->pluck('id'))
            ->get()
            ->map(fn (NfcAvisoSubgrupo $aviso) => [
                'id' => $aviso->id,
                'name' => $aviso->itinerario?->etiquetaCorta(),
                'subgrupo' => $aviso->subgrupo?->nombre,
                'visibility' => $aviso->visibility,
                'activated_at' => $aviso->updated_at?->toIso8601String(),
            ])
            ->values();

        return Inertia::render('TcDashboard/TcDashboard', [
            'subgrupos' => $subgruposAsignados,
            'avisos' => $avisos,
            'totales' => [
                'subgrupos' => $subgruposAsignados->count(),
                'en_curso' => $subgruposAsignados->where('status', 'en_curso')->count(),
                'proximos' => $subgruposAsignados->where('status', 'proximo')->count(),
                'finalizados' => $subgruposAsignados->where('status', 'finalizado')->count(),
                'inscritos' => $subgruposAsignados->sum('inscripciones_count'),
            ],
        ]);
    }

    public function show(Request $request, Subgrupo $subgrupo)
    {
        abort_unless((int) $subgrupo->tc_id === auth()->id(), 403);

        $subgrupo->load(['grupo.paquete', 'tc:id,name']);

        $grupo = $subgrupo->grupo;
        $subgrupo->status = $this->calcularEstado($grupo->fecha_inicio, $grupo->fecha_fin);

        $inscripcionesQuery = $subgrupo->inscripciones()->with([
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

        return Inertia::render('TcDashboard/Show', [
            'subgrupo' => $subgrupo,
            'inscripciones' => $inscripciones,
            'filters' => $request->only(['search']),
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
