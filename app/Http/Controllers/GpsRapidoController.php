<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\GpsManual;
use App\Models\Subgrupo;
use Inertia\Inertia;
use Inertia\Response;

class GpsRapidoController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('GpsRapido/Index', [
            'subgruposGps' => Subgrupo::orderBy('nombre')->get(['id', 'grupo_id', 'nombre', 'url_mapa', 'gps_activo']),
            'gruposGps' => Grupo::orderBy('nombre')->get(['id', 'nombre', 'url_mapa_gps', 'gps_activo']),
            'gpsManuales' => GpsManual::query()->latest('updated_at')->get()->map(fn (GpsManual $gps) => [
                'id' => $gps->id,
                'nombre' => $gps->nombre,
                'icono' => $gps->icono,
                'latitud' => $gps->latitud,
                'longitud' => $gps->longitud,
                // APP_URL viene del .env de cada entorno; no usar el host de la petición
                // evita guardar localhost cuando se trabaja desde una instalación local.
                'url' => rtrim((string) config('app.url'), '/').route('gps-manual.show', $gps, false),
                'updated_at' => $gps->updated_at?->toIso8601String(),
            ]),
        ]);
    }
}
