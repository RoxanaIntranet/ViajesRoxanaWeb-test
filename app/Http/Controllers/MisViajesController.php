<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Inscripcion;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Carbon\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MisViajesController extends Controller
{
    public function index()
    {
        // Obtener los IDs de los hijos del usuario autenticado
        $hijosIds = auth()->user()->hijos()->pluck('id');

        // Obtener los IDs de grupos únicos donde están inscritos los hijos
        $gruposIds = Inscripcion::whereIn('hijo_id', $hijosIds)
            ->pluck('grupo_id')
            ->unique();

        // Obtener solo los grupos donde están inscritos los hijos del usuario
        $grupos = Grupo::with('paquete')
            ->whereIn('id', $gruposIds)
            ->where('activo', true)
            ->orderBy('fecha_inicio', 'asc')
            ->get();

        // Agregar el status calculado a cada grupo
        $viajes = $grupos->map(function ($grupo) {
            $today = Carbon::now();
            $fechaInicio = Carbon::parse($grupo->fecha_inicio);
            $fechaFin = Carbon::parse($grupo->fecha_fin);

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
            'viajes' => $viajes
        ]);
    }

    public function show(Grupo $grupo)
    {
        abort_unless($this->usuarioTieneAccesoAlGrupo($grupo), 403);

        // Cargar el grupo con su paquete y relaciones necesarias
        $grupo->load(['paquete', 'inscripciones', 'trazabilidades']);

        return Inertia::render('MisViajes/Show', [
            'grupo' => $grupo
        ]);
    }

    /**
     * Descarga el PDF del grupo sin abrir una pestaña nueva.
     * El navegador ignora download en URLs de otro dominio; por eso
     * Laravel trae el archivo y lo responde con Content-Disposition: attachment.
     */
    public function descargarDocumento(Grupo $grupo, int $documento): StreamedResponse
    {
        abort_unless($this->usuarioTieneAccesoAlGrupo($grupo), 403);
        abort_unless($grupo->activo, 404);

        $item = ($grupo->documentos_links ?? [])[$documento] ?? null;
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

        $filename = (Str::slug($item['titulo'] ?? '') ?: 'documento') . '.pdf';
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
     * Prepara documentos con el icono guardado y una URL de descarga del propio sitio.
     */
    private function documentosParaDescarga(Grupo $grupo): array
    {
        return collect($grupo->documentos_links ?? [])
            ->values()
            ->map(function ($doc, int $index) use ($grupo) {
                $url = trim((string) ($doc['url'] ?? ''));

                if ($url === '') {
                    return null;
                }

                $icono = $doc['icono'] ?? null;

                return [
                    'titulo' => $doc['titulo'] ?? '',
                    'url' => $url,
                    'icono' => in_array($icono, Grupo::DOCUMENTO_ICONOS, true)
                        ? $icono
                        : 'FileText',
                    'descripcion' => $doc['descripcion'] ?? null,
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