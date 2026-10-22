<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Services\TripTrackingService;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Carbon\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MisViajesController extends Controller
{
    public function index(TripTrackingService $tracking)
    {
        $hijos = auth()->user()->hijos()->select('id', 'nombres')->get();
        $hijo = $hijos->firstWhere('id', request()->query('hijo')) ?? $hijos->first();

        // La vista muestra los viajes del estudiante seleccionado en el panel.
        $gruposIds = Inscripcion::where('hijo_id', $hijo?->id ?? 0)
            ->pluck('grupo_id')
            ->unique();

        // Obtener solo los grupos donde están inscritos los hijos del usuario
        $grupos = Grupo::with('paquete')
            ->whereIn('id', $gruposIds)
            ->where('activo', true)
            ->orderBy('fecha_inicio', 'asc')
            ->get();

        // Agregar el status calculado a cada grupo
        $viajes = $grupos->map(function ($grupo) use ($hijo, $tracking) {
            $today = Carbon::today();
            $fechaInicio = Carbon::parse($grupo->fecha_inicio)->startOfDay();
            $fechaFin = Carbon::parse($grupo->fecha_fin)->startOfDay();

            if ($fechaInicio <= $today && $today <= $fechaFin) {
                $status = 'en_curso';
            } elseif ($fechaInicio > $today) {
                $status = 'proximo';
            } else {
                $status = 'finalizado';
            }

            return [
                'id' => $grupo->id,
                'nombre' => $grupo->nombre,
                'fecha_inicio' => $grupo->fecha_inicio,
                'fecha_fin' => $grupo->fecha_fin,
                'capacidad' => $grupo->capacidad,
                'activo' => $grupo->activo,
                'status' => $status,
                'documentos_links' => $this->documentosParaDescarga($grupo),
                'itinerario' => $hijo
                    ? $tracking->checkpoints($hijo, $grupo->id, 'child')->values()
                    : [],
                'paquete' => [
                    'id' => $grupo->paquete->id,
                    'nombre' => $grupo->paquete->nombre,
                    'destino' => $grupo->paquete->destino,
                    'descripcion' => $grupo->paquete->descripcion,
                    'imagen_url' => $grupo->paquete->imagen_url,
                ]
            ];
        });

        return Inertia::render('MisViajes', [
            'viajes' => $viajes,
            'estudiante' => $hijo ? ['id' => $hijo->id, 'nombres' => $hijo->nombres] : null,
        ]);
    }

    public function show(Grupo $grupo)
    {
        abort_unless($this->usuarioTieneAccesoAlGrupo($grupo), 403);

        return redirect()->route('mis-viajes.index');
    }

    /**
     * Descarga el PDF del grupo. Los archivos nuevos viven en storage privado;
     * los documentos antiguos con URL remota se siguen trayendo por HTTP.
     */
    public function descargarDocumento(Grupo $grupo, int $documento): StreamedResponse
    {
        abort_unless($this->usuarioTieneAccesoAlGrupo($grupo), 403);
        abort_unless($grupo->activo, 404);

        $item = ($grupo->documentos_links ?? [])[$documento] ?? null;
        abort_unless(is_array($item), 404);

        $filename = (Str::slug($item['titulo'] ?? '') ?: 'documento') . '.pdf';
        $path = trim((string) ($item['path'] ?? ''));

        if ($path !== '' && Storage::disk('local')->exists($path)) {
            return Storage::disk('local')->download($path, $filename, [
                'Content-Type' => 'application/pdf',
            ]);
        }

        $url = trim((string) ($item['url'] ?? ''));
        abort_unless($url !== '' && $this->esUrlPdfRemota($url), 404);

        try {
            $remote = Http::timeout(30)
                ->withHeaders(['Accept' => 'application/pdf'])
                ->get($url);
        } catch (\Throwable) {
            abort(502, 'No se pudo descargar el documento.');
        }

        abort_unless($remote->successful(), 502, 'No se pudo descargar el documento.');

        $body = $remote->body();

        return response()->streamDownload(function () use ($body) {
            echo $body;
        }, $filename, [
            'Content-Type' => 'application/pdf',
        ]);
    }

    private function usuarioTieneAccesoAlGrupo(Grupo $grupo): bool
    {
        $hijosIds = auth()->user()->hijos()->pluck('id');

        return Inscripcion::whereIn('hijo_id', $hijosIds)
            ->where('grupo_id', $grupo->id)
            ->exists();
    }

    /**
     * Prepara documentos con icono y una URL de descarga autenticada del propio sitio.
     */
    private function documentosParaDescarga(Grupo $grupo): array
    {
        return collect($grupo->documentos_links ?? [])
            ->values()
            ->map(function ($doc, int $index) use ($grupo) {
                $path = trim((string) ($doc['path'] ?? ''));
                $url = trim((string) ($doc['url'] ?? ''));
                $tieneArchivo = $path !== '' && Storage::disk('local')->exists($path);
                $tieneUrl = $url !== '';

                if (! $tieneArchivo && ! $tieneUrl) {
                    return null;
                }

                $icono = $doc['icono'] ?? null;

                return [
                    'titulo' => $doc['titulo'] ?? '',
                    'icono' => in_array($icono, Grupo::DOCUMENTO_ICONOS, true)
                        ? $icono
                        : 'FileText',
                    'descripcion' => $doc['descripcion'] ?? null,
                    'nombre_original' => $doc['nombre_original'] ?? null,
                    'download_url' => route('mis-viajes.documentos.descargar', [
                        'grupo' => $grupo->id,
                        'documento' => $index,
                    ]),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    private function esUrlPdfRemota(string $url): bool
    {
        $scheme = parse_url($url, PHP_URL_SCHEME);
        $path = parse_url($url, PHP_URL_PATH);

        return in_array($scheme, ['http', 'https'], true)
            && is_string($path)
            && str_ends_with(strtolower($path), '.pdf');
    }
}
