<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use Carbon\Carbon;
use Inertia\Inertia;

class TcDashboardController extends Controller
{
    public function index()
    {
        $grupos = Grupo::with('paquete')
            ->withCount('inscripciones')
            ->where('tc_id', auth()->id())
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
                ],
            ];
        });

        return Inertia::render('TcDashboard', [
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
