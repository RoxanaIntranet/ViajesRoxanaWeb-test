<?php

namespace App\Http\Controllers;

use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Participante;
use App\Models\Subgrupo;
use App\Models\Paquete;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class GrupoController extends Controller
{
    // Disco `local` = storage/app/private. Los padres descargan por ruta autenticada.
    private function validateGpsDevice($id, $previous = null): void
    {
        if (!$id || (string) $id === (string) $previous) return;
        try { $devices = app(\App\Services\GpsService::class)->devices(); }
        catch (\Throwable) { throw ValidationException::withMessages(['gps_device_id' => 'No se pudo verificar el GPS. Intenta nuevamente.']); }
        if (!collect($devices)->contains('id', (int) $id)) {
            throw ValidationException::withMessages(['gps_device_id' => 'Selecciona un dispositivo disponible.']);
        }
    }

    public function updateGpsDevice(Request $request, Grupo $grupo)
    {
        $validated = $request->validate([
            'url_mapa_gps' => ['nullable', 'url', 'max:500'],
            'gps_activo' => ['required', 'boolean'],
        ]);

        $grupo->update($validated);

        return redirect()->back()->with('success', 'GPS del grupo actualizado.');
    }

    private const DOCUMENTOS_DIR = 'documentos/grupos';

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Grupo::with('paquete');

        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('nombre', 'like', "%{$search}%")
                    ->orWhere('codigo', 'like', "%{$search}%")
                    ->orWhereHas('paquete', function ($pq) use ($search) {
                        $pq->where('nombre', 'like', "%{$search}%")
                            ->orWhere('destino', 'like', "%{$search}%");
                    })
                    ->orWhereHas('subgrupos', function ($sq) use ($search) {
                        $sq->where('nombre', 'like', "%{$search}%")
                            ->orWhere('nombre_encargado_principal', 'like', "%{$search}%")
                            ->orWhere('nombre_encargado_secundario', 'like', "%{$search}%");
                    });
            });
        }

        $grupos = $query
            ->withCount([
                'subgrupos',
                'participantes as participantes_activos_count' => function ($q) {
                    $q->where('estado', '!=', Participante::ESTADO_CANCELADO);
                },
                'participantes as participantes_vinculados_count' => function ($q) {
                    $q->where('estado', Participante::ESTADO_VINCULADO);
                },
            ])
            ->orderBy('created_at', 'desc')
            ->paginate(10);

        return Inertia::render('Grupos/Index', [
            'grupos' => $grupos,
            'filters' => $request->only(['search'])
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $paquetes = Paquete::where('activo', true)
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'destino']);
        $tourCoordinadores = \App\Models\User::where('rol', 3)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        $doctores = \App\Models\User::where('rol', 4)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('Grupos/Create', [
            'paquetes' => $paquetes,
            'tourCoordinadores' => $tourCoordinadores,
            'encargados' => \App\Models\User::where('rol', 5)->where('estado', true)->orderBy('name')->get(['id', 'name', 'email', 'phone']),
            'doctores'=> $doctores
        ]);
        
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'paquete_id' => 'required|exists:paquetes,id',
            'gps_device_id' => ['nullable', 'integer', 'min:1'],
            'url_mapa_equipaje' => ['nullable', 'url', 'max:500'],
            'doctor_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 4),
            ],
            'nombre' => 'required|string|max:255',
            'imagen' => 'nullable|image|mimes:jpeg,png,webp|max:5120',
            'codigo_vuelo' => 'nullable|string|max:255',
            'aerolinea' => 'nullable|string|max:255',
            'fecha_inicio' => 'required|date|after_or_equal:today',
            'fecha_fin' => 'required|date|after_or_equal:fecha_inicio',
            'capacidad' => 'required|integer|min:1|max:1000',
            'tipo_viaje' => 'required|integer|in:1,2,3,4',
            ...$this->reglasKilosEquipaje(),
            'activo' => 'boolean',
            'ver_fichas' => 'boolean',
            'subgrupos' => [
                'nullable',
                'array',
                function (string $attribute, mixed $value, \Closure $fail) use ($request) {
                    $capacidadGrupo = (int) $request->input('capacidad', 0);
                    if ($capacidadGrupo < 1 || ! is_array($value)) {
                        return;
                    }

                    $suma = collect($value)->sum(fn ($subgrupo) => (int) ($subgrupo['capacidad_maxima'] ?? 0));
                    if ($suma > $capacidadGrupo) {
                        $fail("La suma de capacidades de los subgrupos ({$suma}) no puede superar la del grupo ({$capacidadGrupo} personas).");
                    }
                },
            ],
            'subgrupos.*.tc_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 3),
            ],
            'subgrupos.*.nombre' => 'required|string|max:255',
            'subgrupos.*.descripcion' => 'nullable|string',
            'subgrupos.*.tipo_encargado_principal' => 'required|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'subgrupos.*.nombre_encargado_principal' => 'required|string|max:255',
            'subgrupos.*.celular_encargado_principal' => 'required|string|max:20',
            'subgrupos.*.email_encargado_principal' => 'nullable|email|max:255',
            'subgrupos.*.tipo_encargado_secundario' => 'nullable|in:directiva,padre,Jefe,Colegio,director,otro,madre,tutor_legal,familiar',
            'subgrupos.*.nombre_encargado_secundario' => 'nullable|string|max:255',
            'subgrupos.*.celular_encargado_secundario' => 'nullable|string|max:20',
            'subgrupos.*.email_encargado_secundario' => 'nullable|email|max:255',
            'subgrupos.*.capacidad_maxima' => 'required|integer|min:1',
            'subgrupos.*.activo' => 'boolean',
            'subgrupos.*.observaciones' => 'nullable|string',
            ...$this->documentosLinksRules(),
        ]);

        $this->validateGpsDevice($validated['gps_device_id'] ?? null);
        $validated['activo'] = $request->boolean('activo', true);
        $validated['ver_fichas'] = $request->boolean('ver_fichas', true);
        $validated = $this->kilosEquipajeParaGuardar($validated);
        $validated['documentos_links'] = $this->persistirDocumentos($request);
        if ($request->hasFile('imagen')) {
            $validated['imagen'] = $request->file('imagen')->store('grupos', 'public');
        }
        DB::transaction(function () use ($validated) {
            // Extract subgroups data before creating the group
            $subgruposData = $validated['subgrupos'] ?? [];
            unset($validated['subgrupos']);

            $nombreGrupo = strtolower(str_replace(' ', '', $validated['nombre']));
            $anio = date('Y');
            $correlativoGlobal = str_pad((string) (Grupo::count() + 1), 5, '0', STR_PAD_LEFT);
            $validated['codigo'] = "{$nombreGrupo}{$anio}{$correlativoGlobal}";


            // Create the group
            $grupo = Grupo::create($validated);

            // Create subgroups if any
            if (!empty($subgruposData)) {
                foreach ($subgruposData as $subgrupoData) {
                    $subgrupoData['grupo_id'] = $grupo->id;
                    $subgrupoData['activo'] = $subgrupoData['activo'] ?? true;
                    $subgrupoData['tc_id'] = $subgrupoData['tc_id'] ?: null;
                    Subgrupo::create($subgrupoData);
                }
            }
        });

        return Redirect::route('grupos.index')
            ->with('success', 'Grupo creado exitosamente.');
    }

    /**
     * Display the specified resource.
     */
    public function show(Grupo $grupo)
    {
        $grupo->load([
            'paquete',
            'subgrupos' => function ($query) {
                $query->with('tc:id,name')
                    ->withCount('inscripciones')
                    ->orderBy('nombre');
            },
        ]);

        $tourCoordinadores = \App\Models\User::where('rol', 3)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('Grupos/ShowSubgrupos', [
            'grupo' => $grupo,
            'tourCoordinadores' => $tourCoordinadores,
            'encargados' => \App\Models\User::where('rol', 5)->where('estado', true)->orderBy('name')->get(['id', 'name', 'email', 'phone']),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Grupo $grupo)
    {
        $paquetes = Paquete::where('activo', true)
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'destino']);
        $tourCoordinadores = \App\Models\User::where('rol', 3)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);
        $doctores = \App\Models\User::where('rol', 4)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('Grupos/Edit', [
            'grupo' => $grupo->load(['paquete', 'subgrupos']),
            'paquetes' => $paquetes,
            'tourCoordinadores' => $tourCoordinadores,
            'encargados' => \App\Models\User::where('rol', 5)->where('estado', true)->orderBy('name')->get(['id', 'name', 'email', 'phone']),
            'doctores'=> $doctores,
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Grupo $grupo)
    {
        $validated = $request->validate([
            'paquete_id' => 'required|exists:paquetes,id',
            'gps_device_id' => ['nullable', 'integer', 'min:1'],
            'url_mapa_equipaje' => ['nullable', 'url', 'max:500'],
            'doctor_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 4),
            ],
            'nombre' => 'required|string|max:255',
            'imagen' => 'nullable|image|mimes:jpeg,png,webp|max:5120',
            'codigo_vuelo' => 'nullable|string|max:255',
            'aerolinea' => 'nullable|string|max:255',
            'fecha_inicio' => 'required|date',
            'fecha_fin' => 'required|date|after_or_equal:fecha_inicio',
            'capacidad' => 'required|integer|min:1|max:1000',
            'tipo_viaje' => 'required|integer|in:1,2,3,4',
            ...$this->reglasKilosEquipaje(),
            'activo' => 'boolean',
            'ver_fichas' => 'boolean',
            ...$this->documentosLinksRules(),
        ]);

        $this->impedirQuitarRolConMaletas($grupo, $validated);
        $this->validateGpsDevice($validated['gps_device_id'] ?? null, $grupo->gps_device_id);
        $validated['activo'] = $request->boolean('activo', $grupo->activo);
        $validated['ver_fichas'] = $request->boolean('ver_fichas', $grupo->ver_fichas);
        $validated = $this->kilosEquipajeParaGuardar($validated, conservarEnFullDay: true);
        $validated['documentos_links'] = $this->persistirDocumentos($request, $grupo);
        if ($request->hasFile('imagen')) {
            if ($grupo->imagen) \Illuminate\Support\Facades\Storage::disk('public')->delete($grupo->imagen);
            $validated['imagen'] = $request->file('imagen')->store('grupos', 'public');
        }
        $grupo->update($validated);

        return Redirect::route('grupos.index')
            ->with('success', 'Grupo actualizado exitosamente.');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Grupo $grupo)
    {
        // Verificar si el grupo tiene inscripciones
        if ($grupo->inscripciones()->count() > 0) {
            return Redirect::back()
                ->with('error', 'No se puede eliminar el grupo porque tiene inscripciones asociadas.');
        }

        $this->eliminarArchivosDocumentos($grupo->documentos_links ?? []);
        $grupo->delete();

        return Redirect::route('grupos.index')
            ->with('success', 'Grupo eliminado exitosamente.');
    }

    /**
     * Activa o desactiva las fichas médicas y nutricionales del grupo.
     */
    public function toggleVerFichas(Grupo $grupo)
    {
        $grupo->update(['ver_fichas' => ! $grupo->ver_fichas]);

        $estado = $grupo->ver_fichas ? 'Activado' : 'Desactivado';

        return Redirect::back()->with(
            'success',
            "{$estado} el acceso a fichas para el grupo {$grupo->nombre}."
        );
    }

    /**
     * Activa o desactiva el grupo en operación.
     */
    public function toggleStatus(Grupo $grupo)
    {
        $grupo->update(['activo' => ! $grupo->activo]);

        $estado = $grupo->activo ? 'activado' : 'desactivado';

        return Redirect::back()->with(
            'success',
            "Grupo {$grupo->nombre} {$estado} correctamente."
        );
    }

    /**
     * Valida título, icono y PDF de cada documento descargable.
     * El archivo es obligatorio al crear; al editar se puede conservar el path actual.
     */
    private function documentosLinksRules(): array
    {
        return [
            'documentos_links' => 'nullable|array',
            'documentos_links.*.titulo' => 'required|string|max:255',
            'documentos_links.*.icono' => ['required', 'string', Rule::in(Grupo::DOCUMENTO_ICONOS)],
            'documentos_links.*.archivo' => 'nullable|file|mimes:pdf|max:10240',
            'documentos_links.*.path' => 'nullable|string|max:500',
        ];
    }

    /**
     * Guarda los PDF en storage privado y deja en JSON solo metadatos (sin el UploadedFile).
     *
     * @return list<array{titulo: string, icono: string, path: string, nombre_original: string}>
     */
    private function persistirDocumentos(Request $request, ?Grupo $grupo = null): array
    {
        $items = $request->input('documentos_links', []) ?? [];
        $pathsPrevios = collect($grupo?->documentos_links ?? [])
            ->pluck('path')
            ->filter()
            ->values();

        $result = [];
        $pathsConservados = [];

        foreach ($items as $index => $item) {
            $file = $request->file("documentos_links.{$index}.archivo");
            $pathExistente = trim((string) ($item['path'] ?? ''));

            if ($file instanceof UploadedFile) {
                $result[] = [
                    'titulo' => trim((string) ($item['titulo'] ?? '')),
                    'icono' => $item['icono'] ?? 'FileText',
                    'path' => $file->store(self::DOCUMENTOS_DIR, 'local'),
                    'nombre_original' => $file->getClientOriginalName(),
                ];
                continue;
            }

            // Solo reutiliza un path que ya pertenece a este grupo (evita path injection).
            $documentoPrevio = collect($grupo?->documentos_links ?? [])
                ->first(fn ($doc) => ($doc['path'] ?? '') === $pathExistente);

            if ($pathExistente !== '' && $documentoPrevio) {
                $pathsConservados[] = $pathExistente;
                $result[] = [
                    'titulo' => trim((string) ($item['titulo'] ?? '')),
                    'icono' => $item['icono'] ?? 'FileText',
                    'path' => $pathExistente,
                    'nombre_original' => $documentoPrevio['nombre_original'] ?? basename($pathExistente),
                ];
                continue;
            }

            throw ValidationException::withMessages([
                "documentos_links.{$index}.archivo" => 'Debes subir un archivo PDF.',
            ]);
        }

        foreach ($pathsPrevios as $viejo) {
            if (! in_array($viejo, $pathsConservados, true)) {
                $this->deleteDocumentoFile($viejo);
            }
        }

        return $result;
    }

    private function eliminarArchivosDocumentos(array $documentos): void
    {
        foreach ($documentos as $documento) {
            $this->deleteDocumentoFile($documento['path'] ?? null);
        }
    }

    private function deleteDocumentoFile(?string $path): void
    {
        if ($path && Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }
    }

    /**
     * Cabina y bodega son independientes. Full Day no las exige.
     * Si las dos tienen número, no pueden ser el mismo kilo.
     */
    private function reglasKilosEquipaje(): array
    {
        $kilo = ['nullable', 'integer', 'min:'.Grupo::KG_EQUIPAJE_MIN, 'max:'.Grupo::KG_EQUIPAJE_MAX];

        return [
            'kg_cabina' => [
                ...$kilo,
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ((int) request()->input('tipo_viaje') === Grupo::TIPO_VIAJE_FULL_DAY) {
                        return;
                    }

                    $bodega = request()->input('kg_bodega');
                    $cabinaVacia = $value === null || $value === '';
                    $bodegaVacia = $bodega === null || $bodega === '';

                    if ($cabinaVacia && $bodegaVacia) {
                        $fail('Indica los kilos de cabina, de bodega, o de ambas.');
                    }
                },
            ],
            'kg_bodega' => [
                ...$kilo,
                function (string $attribute, mixed $value, \Closure $fail) {
                    $cabina = request()->input('kg_cabina');
                    if ($value === null || $value === '' || $cabina === null || $cabina === '') {
                        return;
                    }

                    if ((int) $value === (int) $cabina) {
                        $fail('La cabina y la bodega deben tener kilos distintos.');
                    }
                },
            ],
        ];
    }

    /**
     * Full Day no usa estas maletas. Al crear se dejan vacías.
     * Al editar se conservan, para no perderlas si el viaje vuelve a pedir equipaje.
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function kilosEquipajeParaGuardar(array $validated, bool $conservarEnFullDay = false): array
    {
        if ((int) ($validated['tipo_viaje'] ?? 0) !== Grupo::TIPO_VIAJE_FULL_DAY) {
            $validated['kg_cabina'] = $validated['kg_cabina'] ?? null;
            $validated['kg_bodega'] = $validated['kg_bodega'] ?? null;

            return $validated;
        }

        if ($conservarEnFullDay) {
            unset($validated['kg_cabina'], $validated['kg_bodega']);

            return $validated;
        }

        $validated['kg_cabina'] = null;
        $validated['kg_bodega'] = null;

        return $validated;
    }

    /**
     * Se puede cambiar el número. No se puede borrar un rol que ya tiene maletas,
     * porque cada hijo solo puede tener una cabina y una bodega.
     *
     * @param  array<string, mixed>  $validated
     */
    private function impedirQuitarRolConMaletas(Grupo $grupo, array $validated): void
    {
        if ((int) ($validated['tipo_viaje'] ?? 0) === Grupo::TIPO_VIAJE_FULL_DAY) {
            return;
        }

        $mensajes = [];

        if (($validated['kg_cabina'] ?? null) === null && $grupo->tieneMaletasDeRol(Equipaje::TIPO_CABINA)) {
            $mensajes['kg_cabina'] = 'No puedes quitar la maleta de cabina: ya hay maletas de ese tipo en el grupo.';
        }

        if (($validated['kg_bodega'] ?? null) === null && $grupo->tieneMaletasDeRol(Equipaje::TIPO_BODEGA)) {
            $mensajes['kg_bodega'] = 'No puedes quitar la maleta de bodega: ya hay maletas de ese tipo en el grupo.';
        }

        if ($mensajes !== []) {
            throw ValidationException::withMessages($mensajes);
        }
    }
}
