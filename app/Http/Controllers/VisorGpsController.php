<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Subgrupo;
use App\Models\VisorGps;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class VisorGpsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('VisoresGps/Index', [
            'grupos' => Grupo::query()->orderBy('nombre')->get([
                'id', 'nombre', 'url_mapa_gps', 'url_mapa_equipaje', 'gps_activo',
            ]),
            'subgrupos' => Subgrupo::query()->with('grupo:id,nombre')->orderBy('nombre')->get([
                'id', 'grupo_id', 'nombre', 'url_mapa', 'gps_activo',
            ]),
            'visores' => VisorGps::query()->with(['grupo:id,nombre', 'subgrupo:id,nombre,grupo_id'])
                ->latest('updated_at')
                ->get()
                ->map(fn (VisorGps $visor) => $this->toArray($visor)),
        ]);
    }

    /** Página pública de solo lectura. */
    public function show(VisorGps $visorGps)
    {
        return view('gps.visor', ['visor' => $visorGps]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);

        $existing = $this->existingForDestination($data);
        if ($existing) {
            DB::transaction(function () use ($existing, $data, $request) {
                $existing->update([...$data, 'updated_by' => $request->user()->id]);
                $this->attach($existing);
            });

            return back()->with('success', 'Ese destino ya tenía visor. Se actualizó el GPS fuente y se mantuvo su enlace público.');
        }

        DB::transaction(function () use ($data, $request) {
            $visor = VisorGps::create([...$data, 'updated_by' => $request->user()->id]);
            $this->attach($visor);
        });

        return back()->with('success', 'Visor GPS creado y vinculado. Su enlace público no cambiará aunque cambies el GPS fuente.');
    }

    public function update(Request $request, VisorGps $visorGps): RedirectResponse
    {
        $data = $this->validated($request);

        if ($other = $this->existingForDestination($data, $visorGps->id)) {
            throw ValidationException::withMessages([
                $data['destino'] === 'subgrupo' ? 'subgrupo_id' : 'grupo_id' => "Este destino ya usa el visor “{$other->nombre}”. Edita ese visor para conservar su enlace público.",
            ]);
        }

        DB::transaction(function () use ($visorGps, $data, $request) {
            $this->detachFromCurrentDestination($visorGps);
            $visorGps->update([...$data, 'updated_by' => $request->user()->id]);
            $this->attach($visorGps);
        });

        return back()->with('success', 'Visor GPS actualizado. El enlace público se mantiene igual.');
    }

    public function destroy(VisorGps $visorGps): RedirectResponse
    {
        $path = route('gps-visor.show', $visorGps, false);

        DB::transaction(function () use ($visorGps, $path) {
            Subgrupo::query()->where('url_mapa', 'like', "%{$path}%")->update(['url_mapa' => null]);
            Grupo::query()->where('url_mapa_gps', 'like', "%{$path}%")->update(['url_mapa_gps' => null]);
            Grupo::query()->where('url_mapa_equipaje', 'like', "%{$path}%")->update(['url_mapa_equipaje' => null]);
            $visorGps->delete();
        });

        return back()->with('success', 'Visor GPS eliminado y retirado de los destinos que lo usaban.');
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'nombre' => ['nullable', 'string', 'max:100'],
            'destino' => ['required', Rule::in(['subgrupo', 'grupo'])],
            'grupo_id' => ['nullable', 'integer', Rule::exists('grupos', 'id')],
            'subgrupo_id' => ['nullable', 'integer', Rule::exists('subgrupos', 'id')],
            'url_origen' => ['required', 'url', 'max:1000'],
        ]);

        if ($data['destino'] === 'subgrupo') {
            $subgrupo = Subgrupo::findOrFail($data['subgrupo_id'] ?? null);
            $data['grupo_id'] = null;
            $data['nombre'] = trim((string) ($data['nombre'] ?? '')) ?: "GPS de {$subgrupo->nombre}";
        } else {
            $grupo = Grupo::findOrFail($data['grupo_id'] ?? null);
            $data['subgrupo_id'] = null;
            $data['nombre'] = trim((string) ($data['nombre'] ?? '')) ?: "GPS de {$grupo->nombre}";
        }

        return $data;
    }

    private function attach(VisorGps $visor): void
    {
        $url = $this->publicUrl($visor);

        if ($visor->destino === 'subgrupo') {
            Subgrupo::query()->whereKey($visor->subgrupo_id)->update([
                'url_mapa' => $url,
                'gps_activo' => true,
            ]);

            return;
        }

        // Los módulos de equipaje existentes consultan una de estas dos
        // columnas según el flujo. Se mantienen sincronizadas para que el
        // mismo visor funcione en todos los accesos de equipaje.
        Grupo::query()->whereKey($visor->grupo_id)->update([
            'url_mapa_gps' => $url,
            'url_mapa_equipaje' => $url,
            'gps_activo' => true,
        ]);
    }

    private function existingForDestination(array $data, ?int $exceptId = null): ?VisorGps
    {
        return VisorGps::query()
            ->where('destino', $data['destino'])
            ->where($data['destino'] === 'subgrupo' ? 'subgrupo_id' : 'grupo_id', $data['destino'] === 'subgrupo' ? $data['subgrupo_id'] : $data['grupo_id'])
            ->when($exceptId, fn ($query) => $query->where('id', '!=', $exceptId))
            ->first();
    }

    private function detachFromCurrentDestination(VisorGps $visor): void
    {
        $path = route('gps-visor.show', $visor, false);

        if ($visor->destino === 'subgrupo') {
            Subgrupo::query()->whereKey($visor->subgrupo_id)->where('url_mapa', 'like', "%{$path}%")
                ->update(['url_mapa' => null]);

            return;
        }

        Grupo::query()->whereKey($visor->grupo_id)->where('url_mapa_gps', 'like', "%{$path}%")
            ->update(['url_mapa_gps' => null]);
        Grupo::query()->whereKey($visor->grupo_id)->where('url_mapa_equipaje', 'like', "%{$path}%")
            ->update(['url_mapa_equipaje' => null]);
    }

    private function toArray(VisorGps $visor): array
    {
        return [
            'id' => $visor->id,
            'nombre' => $visor->nombre,
            'destino' => $visor->destino,
            'grupo_id' => $visor->grupo_id,
            'subgrupo_id' => $visor->subgrupo_id,
            'url_origen' => $visor->url_origen,
            'public_url' => $this->publicUrl($visor),
            'destino_nombre' => $visor->destino === 'subgrupo'
                ? $visor->subgrupo?->nombre
                : $visor->grupo?->nombre,
            'updated_at' => $visor->updated_at?->toIso8601String(),
        ];
    }

    private function publicUrl(VisorGps $visor): string
    {
        return rtrim((string) config('app.url'), '/').route('gps-visor.show', $visor, false);
    }
}
