<?php

namespace App\Services;

use App\Jobs\SendAutorizacionAvisoJob;
use App\Jobs\SendAutorizacionComprobanteJob;
use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use App\Models\AutorizacionVersion;
use App\Models\ContactoEmergencia;
use App\Models\Inscripcion;
use App\Models\Subgrupo;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AutorizacionService
{
    public function __construct(
        private readonly AutorizacionOtpService $otp,
        private readonly AutorizacionPdf $pdf,
    ) {}

    /**
     * Tarjetas del inicio. También crea la fila de quien se vinculó después de publicar.
     *
     * @return list<array{hijo_id: int, hijo_nombre: string, respuesta_id: int, titulo: string, estado: string}>
     */
    public function tarjetasInicio(User $padre): array
    {
        $grupoIds = Inscripcion::query()
            ->where('usuario_id', $padre->id)
            ->whereNotNull('grupo_id')
            ->pluck('grupo_id')
            ->unique()
            ->values();

        $hijoIds = $padre->hijos()->pluck('id');

        if ($grupoIds->isEmpty() || $hijoIds->isEmpty()) {
            return [];
        }

        Autorizacion::query()
            ->where('estado', Autorizacion::PUBLICADA)
            ->whereIn('grupo_id', $grupoIds)
            ->get()
            ->each(function (Autorizacion $autorizacion) {
                // Quien se vincula después de publicar igual recibe el aviso, una sola vez.
                if ($this->sincronizarRespuestas($autorizacion) > 0) {
                    $this->encolarAvisos($autorizacion, true);
                }
            });

        return AutorizacionRespuesta::query()
            ->select('autorizacion_respuestas.*')
            ->join('autorizacion_versiones', 'autorizacion_versiones.id', '=', 'autorizacion_respuestas.autorizacion_version_id')
            ->join('autorizaciones', 'autorizaciones.id', '=', 'autorizacion_respuestas.autorizacion_id')
            ->whereIn('autorizaciones.estado', [Autorizacion::PUBLICADA, Autorizacion::CERRADA])
            ->whereColumn('autorizacion_versiones.numero', 'autorizaciones.version_actual')
            ->whereIn('autorizacion_respuestas.hijo_id', $hijoIds)
            ->with('version:id,titulo')
            ->orderByRaw("case when autorizacion_respuestas.estado = 'pendiente' then 0 else 1 end")
            ->orderBy('autorizacion_respuestas.id')
            ->get()
            ->map(fn (AutorizacionRespuesta $respuesta) => [
                'hijo_id' => $respuesta->hijo_id,
                'hijo_nombre' => $respuesta->nombre_hijo,
                'respuesta_id' => $respuesta->id,
                'titulo' => $respuesta->version->titulo,
                'estado' => $respuesta->estado,
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $datos
     */
    public function crear(User $admin, array $datos): Autorizacion
    {
        return DB::transaction(function () use ($admin, $datos) {
            $this->validarSubgrupos($datos);

            $autorizacion = new Autorizacion($this->textos($datos));
            $autorizacion->grupo_id = (int) $datos['grupo_id'];
            $autorizacion->fecha_limite = $datos['fecha_limite'] ?: null;
            $autorizacion->estado = Autorizacion::BORRADOR;
            $autorizacion->version_actual = 1;
            $autorizacion->created_by = $admin->id;
            $autorizacion->save();
            $autorizacion->subgrupos()->sync($this->idsSubgrupo($datos));

            return $autorizacion;
        });
    }

    /**
     * @param  array<string, mixed>  $datos
     */
    public function actualizar(Autorizacion $autorizacion, array $datos): string
    {
        if ($autorizacion->estado === Autorizacion::CERRADA) {
            throw ValidationException::withMessages([
                'titulo' => 'Esta autorización está cerrada y ya no se edita.',
            ]);
        }

        return DB::transaction(function () use ($autorizacion, $datos) {
            $textos = $this->textos($datos);
            $cambioTexto = Autorizacion::hashContenido($textos) !== Autorizacion::hashContenido($autorizacion->only(Autorizacion::CAMPOS_TEXTO));

            if ($autorizacion->estado === Autorizacion::PUBLICADA) {
                $autorizacion->fill($cambioTexto ? $textos : []);
                $autorizacion->fecha_limite = $datos['fecha_limite'] ?: null;

                if ($cambioTexto) {
                    // La versión anterior queda intacta, con las respuestas que ya se dieron.
                    $autorizacion->version_actual++;
                    $autorizacion->save();
                    $this->crearVersion($autorizacion);
                    $this->sincronizarRespuestas($autorizacion);
                    $this->encolarAvisos($autorizacion, true);

                    return 'version';
                }

                $autorizacion->save();

                return 'plazo';
            }

            $this->validarSubgrupos($datos);
            $autorizacion->fill($textos);
            $autorizacion->grupo_id = (int) $datos['grupo_id'];
            $autorizacion->fecha_limite = $datos['fecha_limite'] ?: null;
            $autorizacion->save();
            $autorizacion->subgrupos()->sync($this->idsSubgrupo($datos));

            return 'borrador';
        });
    }

    public function publicar(Autorizacion $autorizacion): void
    {
        if ($autorizacion->estado === Autorizacion::CERRADA) {
            throw ValidationException::withMessages([
                'estado' => 'Esta autorización está cerrada.',
            ]);
        }

        if ($autorizacion->fecha_limite && $autorizacion->fecha_limite->isPast()) {
            throw ValidationException::withMessages([
                'fecha_limite' => 'La fecha límite ya pasó. Cámbiala antes de publicar.',
            ]);
        }

        DB::transaction(function () use ($autorizacion) {
            if ($autorizacion->estado === Autorizacion::BORRADOR) {
                $this->crearVersion($autorizacion);
                $autorizacion->estado = Autorizacion::PUBLICADA;
                $autorizacion->save();
            }

            $this->sincronizarRespuestas($autorizacion);
            $this->encolarAvisos($autorizacion, true);
        });
    }

    public function cerrar(Autorizacion $autorizacion): void
    {
        if ($autorizacion->estado !== Autorizacion::PUBLICADA) {
            throw ValidationException::withMessages([
                'estado' => 'Solo se puede cerrar una autorización publicada.',
            ]);
        }

        $autorizacion->estado = Autorizacion::CERRADA;
        $autorizacion->save();
    }

    public function eliminar(Autorizacion $autorizacion): void
    {
        // El comprobante vive en un archivo. La base no lo borra al caer la fila.
        $pdfs = $autorizacion->respuestas()->whereNotNull('pdf_path')->pluck('pdf_path')->all();

        $autorizacion->delete();

        if ($pdfs !== []) {
            Storage::disk('local')->delete($pdfs);
        }
    }

    public function sincronizarRespuestas(Autorizacion $autorizacion): int
    {
        $version = $this->versionVigente($autorizacion);

        if (! $version) {
            return 0;
        }

        $creadas = 0;

        foreach ($this->inscripcionesAplicables($autorizacion) as $inscripcion) {
            $hijo = $inscripcion->hijo;

            if (! $hijo) {
                continue;
            }

            $respuesta = AutorizacionRespuesta::query()->firstOrCreate(
                [
                    'autorizacion_version_id' => $version->id,
                    'hijo_id' => $hijo->id,
                ],
                [
                    'autorizacion_id' => $autorizacion->id,
                    'inscripcion_id' => $inscripcion->id,
                    'nombre_hijo' => $hijo->nombres,
                    'documento_hijo' => trim(($hijo->doc_tipo ?: '').' '.($hijo->doc_numero ?: '')),
                    'estado' => AutorizacionRespuesta::PENDIENTE,
                    'codigo' => $this->codigoNuevo(),
                ]
            );

            if ($respuesta->wasRecentlyCreated) {
                $creadas++;
            }
        }

        return $creadas;
    }

    public function reenviar(Autorizacion $autorizacion): int
    {
        if ($autorizacion->estado !== Autorizacion::PUBLICADA) {
            throw ValidationException::withMessages([
                'estado' => 'Publica la autorización antes de avisar.',
            ]);
        }

        return DB::transaction(function () use ($autorizacion) {
            $this->sincronizarRespuestas($autorizacion);

            return $this->encolarAvisos($autorizacion, false);
        });
    }

    public function confirmar(User $padre, AutorizacionRespuesta $respuesta, string $decision, string $code, string $ip, ?string $userAgent): void
    {
        $motivo = $this->motivoBloqueo($respuesta);

        if ($motivo !== null) {
            throw ValidationException::withMessages([
                'decision' => $this->mensajeBloqueo($motivo),
            ]);
        }

        $verificacion = $this->otp->verify($padre, $respuesta, $code);

        if (($verificacion['status'] ?? '') !== 'verified') {
            throw ValidationException::withMessages([
                'code' => $this->otp->mensajeEstado($verificacion),
            ]);
        }

        DB::transaction(function () use ($padre, $respuesta, $decision, $verificacion, $ip, $userAgent) {
            $fresh = AutorizacionRespuesta::query()->whereKey($respuesta->id)->lockForUpdate()->first();

            if (! $fresh || $fresh->estado !== AutorizacionRespuesta::PENDIENTE) {
                throw ValidationException::withMessages([
                    'decision' => 'Ya respondiste esta autorización.',
                ]);
            }

            $hijo = $fresh->hijo;

            $fresh->fill([
                'estado' => $decision,
                'user_id' => $padre->id,
                'nombre_padre' => $padre->name,
                'parentesco' => ContactoEmergencia::parentescoDesdeUsuario($padre->parentesco),
                'nombre_hijo' => $hijo?->nombres ?: $fresh->nombre_hijo,
                'documento_hijo' => $hijo
                    ? trim(($hijo->doc_tipo ?: '').' '.($hijo->doc_numero ?: ''))
                    : $fresh->documento_hijo,
                'leyo_at' => now(),
                'confirmado_at' => now(),
                'canal' => $verificacion['channel'] ?? null,
                'ip' => $ip,
                'user_agent' => Str::limit((string) $userAgent, 255, ''),
            ])->save();
        });

        $respuesta->refresh();

        try {
            $this->pdf->guardar($respuesta);
        } catch (\Throwable $exception) {
            report($exception);
        }

        SendAutorizacionComprobanteJob::dispatch($respuesta->id)->afterCommit();
    }

    public function perteneceAlPadre(AutorizacionRespuesta $respuesta, User $padre): bool
    {
        $respuesta->loadMissing('hijo');

        return (int) $respuesta->hijo?->user_id === (int) $padre->id;
    }

    public function motivoBloqueo(AutorizacionRespuesta $respuesta): ?string
    {
        $respuesta->loadMissing(['autorizacion', 'version']);
        $autorizacion = $respuesta->autorizacion;

        if ($respuesta->estado !== AutorizacionRespuesta::PENDIENTE) {
            return 'ya';
        }

        if ($autorizacion->estado === Autorizacion::CERRADA) {
            return 'cerrada';
        }

        if ($autorizacion->estado !== Autorizacion::PUBLICADA) {
            return 'borrador';
        }

        if ((int) $respuesta->version->numero !== (int) $autorizacion->version_actual) {
            return 'version';
        }

        if ($autorizacion->fecha_limite && $autorizacion->fecha_limite->isPast()) {
            return 'plazo';
        }

        return null;
    }

    public function mensajeBloqueo(string $motivo): string
    {
        return match ($motivo) {
            'cerrada' => 'Esta autorización ya no admite respuestas.',
            'plazo' => 'El plazo para responder ya terminó.',
            'version' => 'Esta información cambió. Vuelve al inicio y lee la nueva.',
            'ya' => 'Ya respondiste esta autorización.',
            default => 'Esta autorización todavía no está disponible.',
        };
    }

    /**
     * @return array<string, mixed>
     */
    public function presentarPadre(AutorizacionRespuesta $respuesta, User $padre): array
    {
        $respuesta->loadMissing(['version', 'autorizacion', 'hijo']);
        $version = $respuesta->version;
        $motivo = $this->motivoBloqueo($respuesta);
        $nueva = null;

        if ($motivo === 'version') {
            $nueva = AutorizacionRespuesta::query()
                ->select('autorizacion_respuestas.id')
                ->join('autorizacion_versiones', 'autorizacion_versiones.id', '=', 'autorizacion_respuestas.autorizacion_version_id')
                ->where('autorizacion_respuestas.autorizacion_id', $respuesta->autorizacion_id)
                ->where('autorizacion_respuestas.hijo_id', $respuesta->hijo_id)
                ->where('autorizacion_respuestas.estado', AutorizacionRespuesta::PENDIENTE)
                ->where('autorizacion_versiones.numero', $respuesta->autorizacion->version_actual)
                ->value('autorizacion_respuestas.id');
        }

        return [
            'respuesta_id' => $respuesta->id,
            'titulo' => $version->titulo,
            'detalle_html' => AutorizacionTexto::htmlParaMostrar($version->detalle),
            'si_no_autoriza' => filled($version->si_no_autoriza) ? $version->si_no_autoriza : null,
            'documento' => $respuesta->documento_hijo ?: null,
            'declaracion' => Autorizacion::DECLARACION,
            'casilla' => Autorizacion::CASILLA,
            'hijo_nombre' => $respuesta->nombre_hijo,
            'estado' => $respuesta->estado,
            'respuesta' => $respuesta->etiquetaRespuesta(),
            'puede_responder' => $motivo === null,
            'motivo' => $motivo === 'ya' ? null : $motivo,
            'codigo' => $respuesta->estado === AutorizacionRespuesta::PENDIENTE ? null : $respuesta->codigo,
            'confirmado_en' => $respuesta->confirmado_at?->timezone('America/Lima')->format('d/m/Y H:i'),
            'comprobante_url' => $respuesta->estado === AutorizacionRespuesta::PENDIENTE
                ? null
                : route('mis-autorizaciones.comprobante', $respuesta),
            'canales' => $this->otp->canalesDisponibles($padre),
            'nueva_respuesta_id' => $nueva,
        ];
    }

    /**
     * @return array{autorizados: int, no_autorizados: int, pendientes: int}
     */
    public function conteos(Autorizacion $autorizacion): array
    {
        $version = $this->versionVigente($autorizacion);
        $conteos = $version
            ? AutorizacionRespuesta::query()
                ->where('autorizacion_version_id', $version->id)
                ->selectRaw('estado, count(*) as total')
                ->groupBy('estado')
                ->pluck('total', 'estado')
            : collect();

        return [
            'autorizados' => (int) ($conteos[AutorizacionRespuesta::AUTORIZADO] ?? 0),
            'no_autorizados' => (int) ($conteos[AutorizacionRespuesta::NO_AUTORIZADO] ?? 0),
            'pendientes' => (int) ($conteos[AutorizacionRespuesta::PENDIENTE] ?? 0),
        ];
    }

    public function asegurarPdf(AutorizacionRespuesta $respuesta): string
    {
        if ($respuesta->pdf_path && \Illuminate\Support\Facades\Storage::disk('local')->exists($respuesta->pdf_path)) {
            return $respuesta->pdf_path;
        }

        return $this->pdf->guardar($respuesta);
    }

    private function crearVersion(Autorizacion $autorizacion): AutorizacionVersion
    {
        return $autorizacion->versiones()->create([
            ...$autorizacion->only(Autorizacion::CAMPOS_TEXTO),
            'numero' => $autorizacion->version_actual,
            'contenido_hash' => Autorizacion::hashContenido($autorizacion->only(Autorizacion::CAMPOS_TEXTO)),
        ]);
    }

    private function versionVigente(Autorizacion $autorizacion): ?AutorizacionVersion
    {
        return $autorizacion->versiones()->where('numero', $autorizacion->version_actual)->first();
    }

    /**
     * @return \Illuminate\Support\Collection<int, Inscripcion>
     */
    private function inscripcionesAplicables(Autorizacion $autorizacion)
    {
        $subgrupoIds = $autorizacion->subgrupos()->pluck('subgrupos.id');

        $query = Inscripcion::query()
            ->where('grupo_id', $autorizacion->grupo_id)
            ->whereNotNull('hijo_id')
            ->whereNotNull('usuario_id')
            ->with('hijo:id,nombres,doc_tipo,doc_numero');

        if ($subgrupoIds->isNotEmpty()) {
            $query->whereIn('subgrupo_id', $subgrupoIds);
        }

        return $query->get();
    }

    private function encolarAvisos(Autorizacion $autorizacion, bool $soloSinAviso): int
    {
        $version = $this->versionVigente($autorizacion);

        if (! $version) {
            return 0;
        }

        $query = AutorizacionRespuesta::query()
            ->where('autorizacion_version_id', $version->id)
            ->where('estado', AutorizacionRespuesta::PENDIENTE);

        if ($soloSinAviso) {
            $query->whereNull('aviso_enviado_at');
        }

        $ids = $query->pluck('id');

        if ($ids->isEmpty()) {
            return 0;
        }

        AutorizacionRespuesta::query()
            ->whereIn('id', $ids)
            ->update(['aviso_enviado_at' => now()]);

        // afterCommit: el worker no debe leer la fila antes de que el guardado confirme.
        foreach ($ids as $id) {
            SendAutorizacionAvisoJob::dispatch($id)->afterCommit();
        }

        return $ids->count();
    }

    /**
     * @param  array<string, mixed>  $datos
     * @return array<string, string>
     */
    private function textos(array $datos): array
    {
        $textos = [];

        foreach (Autorizacion::CAMPOS_TEXTO as $campo) {
            $valor = trim((string) ($datos[$campo] ?? ''));

            // El detalle queda en el HTML que verán el padre y el PDF.
            $textos[$campo] = $campo === 'detalle'
                ? AutorizacionTexto::canonical($valor)
                : trim(strip_tags($valor));
        }

        return $textos;
    }

    /**
     * @param  array<string, mixed>  $datos
     */
    private function validarSubgrupos(array $datos): void
    {
        $ids = $this->idsSubgrupo($datos);

        if ($ids === []) {
            return;
        }

        $validos = Subgrupo::query()
            ->where('grupo_id', $datos['grupo_id'])
            ->whereIn('id', $ids)
            ->count();

        if ($validos !== count($ids)) {
            throw ValidationException::withMessages([
                'subgrupo_ids' => 'Elige subgrupos de este grupo.',
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $datos
     * @return list<int>
     */
    private function idsSubgrupo(array $datos): array
    {
        return collect($datos['subgrupo_ids'] ?? [])
            ->filter(fn ($id) => $id !== null && $id !== '')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();
    }

    private function codigoNuevo(): string
    {
        do {
            $codigo = 'AR-'.strtoupper(Str::random(8));
        } while (AutorizacionRespuesta::query()->where('codigo', $codigo)->exists());

        return $codigo;
    }
}
