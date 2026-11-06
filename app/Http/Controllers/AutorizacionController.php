<?php

namespace App\Http\Controllers;

use App\Http\Requests\AutorizacionRequest;
use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use App\Models\Grupo;
use App\Models\Subgrupo;
use App\Services\AutorizacionService;
use App\Services\AutorizacionTexto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AutorizacionController extends Controller
{
    public function __construct(private readonly AutorizacionService $autorizaciones) {}

    public function index(): Response
    {
        $filas = Autorizacion::query()
            ->with(['grupo:id,nombre', 'subgrupos:id,nombre,grupo_id'])
            ->latest('id')
            ->get()
            ->map(fn (Autorizacion $autorizacion) => [
                'id' => $autorizacion->id,
                'titulo' => $autorizacion->titulo,
                'grupo_id' => $autorizacion->grupo_id,
                'grupo' => $autorizacion->grupo?->nombre,
                'subgrupo_ids' => $autorizacion->subgrupos->pluck('id')->all(),
                'subgrupos' => $autorizacion->subgrupos->pluck('nombre')->all(),
                'estado' => $autorizacion->estado,
                'finalidad' => $autorizacion->finalidad,
                'tiene_anexo' => filled($autorizacion->anexo_sha256),
                'version' => $autorizacion->version_actual,
                'fecha_limite' => $autorizacion->fecha_limite?->toIso8601String(),
                'conteos' => $this->autorizaciones->conteos($autorizacion),
            ]);

        return Inertia::render('Autorizaciones/Index', [
            'autorizaciones' => $filas,
            'subgrupos' => Subgrupo::query()
                ->with('grupo:id,nombre')
                ->orderBy('nombre')
                ->get(['id', 'grupo_id', 'nombre'])
                ->map(fn (Subgrupo $subgrupo) => [
                    'id' => $subgrupo->id,
                    'nombre' => $subgrupo->nombre,
                    'grupo_id' => $subgrupo->grupo_id,
                    'grupo' => $subgrupo->grupo?->nombre,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Autorizaciones/Form', [
            'autorizacion' => null,
            ...$this->catalogo(),
            ...$this->textosFijos(),
        ]);
    }

    public function vistaPrevia(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'detalle' => ['nullable', 'string', 'max:60000'],
        ]);

        $html = AutorizacionTexto::canonical((string) ($datos['detalle'] ?? ''));
        $mostrar = AutorizacionTexto::htmlParaMostrar($html);
        $plano = AutorizacionTexto::plano($html);

        if ($html !== $mostrar || strlen($html) > 20000 || mb_strlen($plano) > 4000) {
            return response()->json([
                'message' => 'El texto puede tener hasta 4000 caracteres, sin contar negritas ni títulos.',
            ], 422);
        }

        return response()->json([
            'html' => $html,
            'caracteres' => mb_strlen($plano),
        ]);
    }

    public function store(AutorizacionRequest $request): RedirectResponse
    {
        $autorizacion = $this->autorizaciones->crear($request->user(), $request->datos(), $request->anexo());

        return redirect()
            ->route('autorizaciones.show', $autorizacion)
            ->with('success', 'Guardamos el borrador. Revísalo y publícalo cuando el texto esté listo.');
    }

    public function show(Request $request, Autorizacion $autorizacion): Response
    {
        if ($autorizacion->estado === Autorizacion::PUBLICADA) {
            $this->autorizaciones->sincronizarRespuestas($autorizacion);
        }

        $historico = $request->boolean('historico');
        $versionId = $autorizacion->versiones()->where('numero', $autorizacion->version_actual)->value('id');

        $respuestas = AutorizacionRespuesta::query()
            ->where('autorizacion_id', $autorizacion->id)
            ->when(! $historico, fn ($query) => $query->where('autorizacion_version_id', $versionId))
            ->with(['version:id,numero,finalidad,anexo_sha256', 'inscripcion:id,subgrupo_id', 'inscripcion.subgrupo:id,nombre'])
            ->orderBy('nombre_hijo')
            ->get()
            ->map(fn (AutorizacionRespuesta $respuesta) => $this->fila($respuesta));

        $anteriores = $versionId
            ? AutorizacionRespuesta::query()
                ->where('autorizacion_id', $autorizacion->id)
                ->where('autorizacion_version_id', '!=', $versionId)
                ->count()
            : 0;

        return Inertia::render('Autorizaciones/Show', [
            'autorizacion' => [
                'id' => $autorizacion->id,
                'titulo' => $autorizacion->titulo,
                'detalle_html' => AutorizacionTexto::htmlParaMostrar($autorizacion->detalle),
                'huella' => $autorizacion->versiones()->where('numero', $autorizacion->version_actual)->value('contenido_hash'),
                'estado' => $autorizacion->estado,
                'finalidad' => $autorizacion->finalidad,
                'anexo_nombre' => $autorizacion->anexo_nombre,
                'anexo_url' => $autorizacion->anexo_path ? route('autorizaciones.anexo', $autorizacion) : null,
                'version' => $autorizacion->version_actual,
                'fecha_limite' => $autorizacion->fecha_limite?->timezone('America/Lima')->format('d/m/Y H:i'),
                'grupo' => $autorizacion->grupo()->value('nombre'),
                'alcance' => $autorizacion->subgrupos()->pluck('nombre')->all(),
                'conteos' => $this->autorizaciones->conteos($autorizacion),
                'puede_publicar' => $autorizacion->estado === Autorizacion::BORRADOR,
                'puede_cerrar' => $autorizacion->estado === Autorizacion::PUBLICADA,
                'puede_avisar' => $autorizacion->estado === Autorizacion::PUBLICADA,
            ],
            'respuestas' => $respuestas,
            'subgrupos' => $this->subgruposDelAlcance($autorizacion),
            'historico' => $historico,
            'hay_anteriores' => $anteriores > 0,
        ]);
    }

    public function edit(Autorizacion $autorizacion): Response
    {
        $autorizacion->load('subgrupos:id');

        return Inertia::render('Autorizaciones/Form', [
            'autorizacion' => [
                'id' => $autorizacion->id,
                'grupo_id' => $autorizacion->grupo_id,
                'subgrupo_ids' => $autorizacion->subgrupos->pluck('id')->all(),
                'titulo' => $autorizacion->titulo,
                'detalle' => AutorizacionTexto::canonical($autorizacion->detalle),
                'si_no_autoriza' => $autorizacion->si_no_autoriza,
                'fecha_limite' => $autorizacion->fecha_limite?->format('Y-m-d\TH:i'),
                'estado' => $autorizacion->estado,
                'finalidad' => $autorizacion->finalidad ?: Autorizacion::PARTICIPACION,
                'anexo_nombre' => $autorizacion->anexo_nombre,
                'anexo_url' => $autorizacion->anexo_path ? route('autorizaciones.anexo', $autorizacion) : null,
                'version' => $autorizacion->version_actual,
            ],
            ...$this->catalogo(),
            ...$this->textosFijos(),
        ]);
    }

    public function update(AutorizacionRequest $request, Autorizacion $autorizacion): RedirectResponse
    {
        $efecto = $this->autorizaciones->actualizar($autorizacion, $request->datos(), $request->anexo());

        $mensaje = match ($efecto) {
            'version' => 'Publicamos una versión nueva. Los padres tienen que responder otra vez.',
            'plazo' => 'Actualizamos la fecha límite. Las respuestas ya dadas siguen vigentes.',
            default => 'Guardamos el borrador.',
        };

        return redirect()->route('autorizaciones.show', $autorizacion)->with('success', $mensaje);
    }

    public function publicar(Autorizacion $autorizacion): RedirectResponse
    {
        $this->autorizaciones->publicar($autorizacion);

        return back()->with('success', 'La autorización ya está publicada. El aviso de WhatsApp se envía con el botón, cuando tú lo decidas.');
    }

    public function cerrar(Autorizacion $autorizacion): RedirectResponse
    {
        $this->autorizaciones->cerrar($autorizacion);

        return back()->with('success', 'Cerramos la autorización. Ya no se pueden registrar respuestas.');
    }

    public function reenviar(Autorizacion $autorizacion): RedirectResponse
    {
        $avisos = $this->autorizaciones->reenviar($autorizacion);

        return back()->with('success', $avisos > 0
            ? "Avisamos a {$avisos} ".($avisos === 1 ? 'familia que no ha respondido.' : 'familias que no han respondido.')
            : 'No hay respuestas pendientes.');
    }

    public function destroy(Autorizacion $autorizacion): RedirectResponse
    {
        $this->autorizaciones->eliminar($autorizacion);

        return redirect()->route('autorizaciones.index')->with('success', 'Eliminamos la autorización.');
    }

    public function exportar(Request $request, Autorizacion $autorizacion): StreamedResponse
    {
        $historico = $request->boolean('historico');
        $versionId = $autorizacion->versiones()->where('numero', $autorizacion->version_actual)->value('id');

        $respuestas = AutorizacionRespuesta::query()
            ->where('autorizacion_id', $autorizacion->id)
            ->when(! $historico, fn ($query) => $query->where('autorizacion_version_id', $versionId))
            ->with(['version:id,numero,finalidad,anexo_sha256', 'inscripcion:id,subgrupo_id', 'inscripcion.subgrupo:id,nombre'])
            ->orderBy('nombre_hijo')
            ->get();

        $nombre = 'autorizaciones-'.$autorizacion->id.'.csv';

        return response()->streamDownload(function () use ($respuestas) {
            $salida = fopen('php://output', 'w');
            fwrite($salida, "\xEF\xBB\xBF");
            fputcsv($salida, ['Alumno', 'Documento', 'Subgrupo', 'Apoderado', 'Parentesco', 'Respuesta', 'Fecha', 'Versión', 'Código', 'IP']);

            foreach ($respuestas as $respuesta) {
                fputcsv($salida, [
                    $respuesta->nombre_hijo,
                    $respuesta->documento_hijo,
                    $respuesta->inscripcion?->subgrupo?->nombre,
                    $respuesta->nombre_padre,
                    $respuesta->parentesco,
                    $respuesta->etiquetaRespuesta(),
                    $respuesta->confirmado_at?->timezone('America/Lima')->format('d/m/Y H:i'),
                    $respuesta->version?->numero,
                    $respuesta->codigo,
                    $respuesta->ip,
                ]);
            }

            fclose($salida);
        }, $nombre, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * @return array{frases: array<string, array<string, string>>}
     */
    private function textosFijos(): array
    {
        return [
            'frases' => [
                'participacion' => Autorizacion::frases(Autorizacion::PARTICIPACION, false),
                'participacion_anexo' => Autorizacion::frases(Autorizacion::PARTICIPACION, true),
                'conformidad' => Autorizacion::frases(Autorizacion::CONFORMIDAD, false),
                'conformidad_anexo' => Autorizacion::frases(Autorizacion::CONFORMIDAD, true),
                'eliminar_cuenta' => Autorizacion::frases(Autorizacion::ELIMINAR_CUENTA, false),
            ],
        ];
    }

    public function anexo(Autorizacion $autorizacion): StreamedResponse
    {
        if (! $autorizacion->anexo_path || ! Storage::disk('local')->exists($autorizacion->anexo_path)) {
            abort(404);
        }

        return Storage::disk('local')->response(
            $autorizacion->anexo_path,
            Autorizacion::nombreAnexoDescarga($autorizacion->anexo_nombre)
        );
    }

    /**
     * Subgrupos a los que se envió. Si no se marcó ninguno, son los del grupo.
     *
     * @return list<array{id: int, nombre: string}>
     */
    private function subgruposDelAlcance(Autorizacion $autorizacion): array
    {
        $asignados = $autorizacion->subgrupos()->orderBy('nombre')->get(['subgrupos.id', 'subgrupos.nombre']);
        $lista = $asignados->isNotEmpty()
            ? $asignados
            : Subgrupo::query()->where('grupo_id', $autorizacion->grupo_id)->orderBy('nombre')->get(['id', 'nombre']);

        return $lista->map(fn (Subgrupo $subgrupo) => [
            'id' => $subgrupo->id,
            'nombre' => $subgrupo->nombre,
        ])->all();
    }

    private function catalogo(): array
    {
        return [
            'grupos' => Grupo::query()->orderBy('nombre')->get(['id', 'nombre']),
            'subgrupos' => Subgrupo::query()->orderBy('nombre')->get(['id', 'grupo_id', 'nombre']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function fila(AutorizacionRespuesta $respuesta): array
    {
        return [
            'id' => $respuesta->id,
            'alumno' => $respuesta->nombre_hijo,
            'documento' => $respuesta->documento_hijo,
            'padre' => $respuesta->nombre_padre,
            'parentesco' => $respuesta->parentesco,
            'estado' => $respuesta->estado,
            'respuesta' => $respuesta->etiquetaRespuesta(),
            'confirmado_en' => $respuesta->confirmado_at?->timezone('America/Lima')->format('d/m/Y H:i'),
            'version' => $respuesta->version?->numero,
            'subgrupo_id' => $respuesta->inscripcion?->subgrupo_id,
            'subgrupo' => $respuesta->inscripcion?->subgrupo?->nombre,
            'codigo' => $respuesta->codigo,
            'comprobante_url' => $respuesta->estado === AutorizacionRespuesta::PENDIENTE
                ? null
                : route('mis-autorizaciones.comprobante', $respuesta),
        ];
    }
}
