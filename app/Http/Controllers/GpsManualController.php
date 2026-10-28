<?php

namespace App\Http\Controllers;

use App\Models\GpsManual;
use App\Models\Grupo;
use App\Models\Subgrupo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\DB;

class GpsManualController extends Controller
{
    public function show(GpsManual $gpsManual)
    {
        return view('gps.manual', ['gps' => $gpsManual]);
    }

    public function store(Request $request)
    {
        $validated = $this->validated($request);
        GpsManual::create([...$validated, 'updated_by' => $request->user()->id]);

        return Redirect::back()->with('success', 'Ubicación manual creada. Ya puedes seleccionarla como enlace GPS.');
    }

    public function update(Request $request, GpsManual $gpsManual)
    {
        $gpsManual->update([...$this->validated($request), 'updated_by' => $request->user()->id]);

        return Redirect::back()->with('success', 'Ubicación manual actualizada. El mismo enlace mostrará el nuevo punto.');
    }

    public function destroy(GpsManual $gpsManual)
    {
        $path = route('gps-manual.show', $gpsManual, false);

        DB::transaction(function () use ($gpsManual, $path) {
            // El enlace puede haber sido guardado con otro dominio o puerto. Se limpia
            // por su ruta estable para evitar mapas rotos tras cambiar APP_URL.
            Subgrupo::query()->where('url_mapa', 'like', "%{$path}")->update(['url_mapa' => null]);
            Grupo::query()->where('url_mapa_gps', 'like', "%{$path}")->update(['url_mapa_gps' => null]);
            $gpsManual->delete();
        });

        return Redirect::back()->with('success', 'Ubicación manual eliminada. Se retiró de los GPS que la usaban.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'nombre' => ['required', 'string', 'max:100'],
            'icono' => ['required', 'string', 'in:'.implode(',', array_keys(GpsManual::ICONOS))],
            'latitud' => ['required', 'numeric', 'between:-90,90'],
            'longitud' => ['required', 'numeric', 'between:-180,180'],
        ]);
    }
}
