<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Participante;
use App\Models\Subgrupo;
use App\Models\Paquete;
use App\Services\ImageStorageService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

class GrupoController extends Controller
{
    private const IMAGEN_DIR = 'grupos';

    public function __construct(private ImageStorageService $imageStorage)
    {
    }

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
            'doctor_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 4),
            ],
            'nombre' => 'required|string|max:255',
            'imagen' => 'required|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'codigo_vuelo' => 'nullable|string|max:255',
            'aerolinea' => 'nullable|string|max:255',
            'fecha_inicio' => 'required|date|after_or_equal:today',
            'fecha_fin' => 'required|date|after_or_equal:fecha_inicio',
            'capacidad' => 'required|integer|min:1|max:1000',
            'tipo_viaje' => 'required|integer|in:1,2,3,4',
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
        $validated['documentos_links'] = $this->persistirDocumentos($request);
        $newImagePath = $this->imageStorage->store($request->file('imagen'), self::IMAGEN_DIR);
        $validated['imagen'] = $newImagePath;

        try {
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
        } catch (Throwable $e) {
            $this->imageStorage->delete($newImagePath);
            throw $e;
        }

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
            'doctor_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('rol', 4),
            ],
            'nombre' => 'required|string|max:255',
            'imagen' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'codigo_vuelo' => 'nullable|string|max:255',
            'aerolinea' => 'nullable|string|max:255',
            'fecha_inicio' => 'required|date',
            'fecha_fin' => 'required|date|after_or_equal:fecha_inicio',
            'capacidad' => 'required|integer|min:1|max:1000',
            'tipo_viaje' => 'required|integer|in:1,2,3,4',
            'activo' => 'boolean',
            'ver_fichas' => 'boolean',
            ...$this->documentosLinksRules(),
        ]);

        $this->validateGpsDevice($validated['gps_device_id'] ?? null, $grupo->gps_device_id);
        $validated['activo'] = $request->boolean('activo', $grupo->activo);
        $validated['ver_fichas'] = $request->boolean('ver_fichas', $grupo->ver_fichas);
        $validated['documentos_links'] = $this->persistirDocumentos($request, $grupo);
        $newImagePath = null;
        $oldImagePath = null;
        if ($request->hasFile('imagen')) {
            $newImagePath = $this->imageStorage->store($request->file('imagen'), self::IMAGEN_DIR);
            $oldImagePath = $grupo->imagen;
            $validated['imagen'] = $newImagePath;
        } else {
            unset($validated['imagen']);
        }

        try {
            $grupo->update($validated);
        } catch (Throwable $e) {
            $this->imageStorage->delete($newImagePath);
            throw $e;
        }
        $this->imageStorage->delete($oldImagePath);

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
        $this->imageStorage->delete($grupo->imagen);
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
}
