<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PulseraNfc extends Model
{
    use HasFactory;

    public const TIPO_ALUMNO = 1;

    public const TIPO_MALETA = 2;

    public const TIPOS = [
        self::TIPO_ALUMNO => 'Alumno',
        self::TIPO_MALETA => 'Maleta',
    ];

    public const ESTADO_DISPONIBLE = 1;

    public const ESTADO_ASIGNADA = 2;

    public const ESTADO_PERDIDA = 3;

    public const ESTADO_BLOQUEADA = 4;

    public const ESTADO_DANADA = 5;

    public const ESTADOS = [
        self::ESTADO_DISPONIBLE => 'Disponible',
        self::ESTADO_ASIGNADA => 'Asignada',
        self::ESTADO_PERDIDA => 'Perdida',
        self::ESTADO_BLOQUEADA => 'Bloqueada',
        self::ESTADO_DANADA => 'Dañada',
    ];

    protected $table = 'pulseras_nfc';

    protected $appends = ['url_publica'];

    protected $fillable = [
        'hijo_id',
        'participante_id',
        'tipo',
        'equipaje_id',
        'nombre',
        'token',
        'estado',
    ];

    protected $casts = [
        'hijo_id' => 'integer',
        'participante_id' => 'integer',
        'tipo' => 'integer',
        'equipaje_id' => 'integer',
        'estado' => 'integer',
    ];

    public function getUrlPublicaAttribute(): string
    {
        return rtrim(config('app.url'), '/').route(
            $this->esMaleta() ? 'ficha-publica.maleta' : 'ficha-publica.show',
            ['token' => $this->token], false,
        );
    }

    public function esMaleta(): bool
    {
        return (int) $this->tipo === self::TIPO_MALETA;
    }

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }

    public function participante()
    {
        return $this->belongsTo(Participante::class);
    }

    public function equipaje()
    {
        return $this->belongsTo(Equipaje::class);
    }

    public function tieneDestinoAsignado(): bool
    {
        if ($this->hijo_id !== null || $this->participante_id !== null) {
            return true;
        }

        return $this->esMaleta() && $this->equipaje_id !== null;
    }

    /**
     * Destino y estado van juntos: una asignación nueva (o Disponible con destino)
     * pasa a Asignada. Sin destino, Asignada vuelve a Disponible.
     * Perdida / bloqueada / dañada se respetan si el destino no cambió.
     */
    public function sincronizarEstadoConDestino(bool $teniaDestino): void
    {
        $tieneDestino = $this->tieneDestinoAsignado();
        $estado = (int) $this->estado;

        if ($tieneDestino) {
            if (! $teniaDestino || $estado === self::ESTADO_DISPONIBLE) {
                $this->estado = self::ESTADO_ASIGNADA;
            }

            return;
        }

        if ($estado === self::ESTADO_ASIGNADA) {
            $this->estado = self::ESTADO_DISPONIBLE;
        }
    }

    public function scopeBuscar(Builder $query, ?string $search): Builder
    {
        $term = trim((string) $search);

        if ($term === '') {
            return $query;
        }

        $like = '%'.$term.'%';
        $needle = mb_strtolower($term);

        return $query->where(function (Builder $q) use ($like, $needle) {
            $q->where('nombre', 'like', $like)
                ->orWhere('token', 'like', $like);

            $tipos = collect(self::TIPOS)
                ->filter(fn (string $label) => str_contains(mb_strtolower($label), $needle))
                ->keys();

            if ($tipos->isNotEmpty()) {
                $q->orWhereIn('tipo', $tipos->all());
            }

            $estados = collect(self::ESTADOS)
                ->filter(fn (string $label) => str_contains(mb_strtolower($label), $needle))
                ->keys();

            if ($estados->isNotEmpty()) {
                $q->orWhereIn('estado', $estados->all());
            }

            $q->orWhereHas('hijo', function (Builder $hijoQuery) use ($like) {
                $hijoQuery->where('nombres', 'like', $like)
                    ->orWhere('doc_numero', 'like', $like);
            })->orWhereHas('participante', function (Builder $participanteQuery) use ($like) {
                $participanteQuery->where('nombres', 'like', $like)
                    ->orWhere('doc_numero', 'like', $like);
            })->orWhereHas('equipaje', function (Builder $equipajeQuery) use ($like, $needle) {
                $tiposMaleta = collect(Equipaje::tipos())
                    ->filter(fn (string $etiqueta) => str_contains(mb_strtolower($etiqueta), $needle))
                    ->keys();

                // $needle vive en scopeBuscar; el closure interno no lo hereda solo.
                $equipajeQuery->where(function (Builder $query) use ($like, $tiposMaleta, $needle) {
                    $query->where('num_etiqueta', 'like', $like)
                        ->orWhere('color', 'like', $like)
                        ->orWhere('marca', 'like', $like);

                    if ($tiposMaleta->isNotEmpty()) {
                        $query->orWhereIn('tip_maleta', $tiposMaleta->all());
                    }

                    if (preg_match('/^\d+$/', $needle)) {
                        $query->orWhere('peso_kg', (int) $needle);
                    }

                    $query->orWhereHas('hijo', function (Builder $hijoQuery) use ($like) {
                        $hijoQuery->where('nombres', 'like', $like)
                            ->orWhere('doc_numero', 'like', $like);
                    });
                });
            });
        });
    }

    public function scopePorEstado(Builder $query, mixed $estado): Builder
    {
        if ($estado === null || $estado === '') {
            return $query;
        }

        $valor = (int) $estado;

        if (! array_key_exists($valor, self::ESTADOS)) {
            return $query;
        }

        return $query->where('estado', $valor);
    }

    public function scopePorTipo(Builder $query, mixed $tipo): Builder
    {
        if ($tipo === null || $tipo === '') {
            return $query;
        }

        $valor = (int) $tipo;

        if (! array_key_exists($valor, self::TIPOS)) {
            return $query;
        }

        return $query->where('tipo', $valor);
    }

    /**
     * El grupo vive en sitios distintos según el destino:
     * padrón del pendiente, inscripción del hijo, o la maleta colgada solo del equipaje.
     */
    /**
     * Misma regla que la columna Grupo / Subgrupo.
     * Con filtro, prioriza la inscripción de ese viaje; si no, la más reciente.
     *
     * @return array{grupo: ?string, subgrupo: ?string}
     */
    public function grupoYSubgrupo(?int $grupoId = null, ?int $subgrupoId = null): array
    {
        if ($this->participante) {
            return [
                'grupo' => $this->participante->grupo?->nombre,
                'subgrupo' => $this->participante->subgrupo?->nombre,
            ];
        }

        $hijo = $this->hijo ?? $this->equipaje?->hijo;
        $inscripciones = $hijo?->inscripciones ?? collect();
        $inscripcion = null;

        if ($subgrupoId) {
            $inscripcion = $inscripciones->first(
                fn ($item) => (int) $item->subgrupo_id === $subgrupoId
            );
        }

        if ($inscripcion === null && $grupoId) {
            $inscripcion = $inscripciones->first(
                fn ($item) => (int) $item->grupo_id === $grupoId
            );
        }

        $inscripcion ??= $inscripciones->first();

        return [
            'grupo' => $inscripcion?->grupo?->nombre,
            'subgrupo' => $inscripcion?->subgrupo?->nombre,
        ];
    }

    public function scopePorGrupo(Builder $query, mixed $grupoId): Builder
    {
        return $this->scopePorViaje($query, 'grupo_id', $grupoId);
    }

    public function scopePorSubgrupo(Builder $query, mixed $subgrupoId): Builder
    {
        return $this->scopePorViaje($query, 'subgrupo_id', $subgrupoId);
    }

    private function scopePorViaje(Builder $query, string $column, mixed $id): Builder
    {
        $valor = (int) $id;

        if ($valor <= 0 || ! in_array($column, ['grupo_id', 'subgrupo_id'], true)) {
            return $query;
        }

        return $query->where(function (Builder $destino) use ($column, $valor) {
            $destino->whereHas(
                'participante',
                fn (Builder $participante) => $participante->where($column, $valor)
            )->orWhereHas(
                'hijo.inscripciones',
                fn (Builder $inscripcion) => $inscripcion->where($column, $valor)
            )->orWhereHas(
                'equipaje.hijo.inscripciones',
                fn (Builder $inscripcion) => $inscripcion->where($column, $valor)
            );
        });
    }

    /**
     * Quita hijo, preinscrito y maleta de todas las pulseras en estado Asignada.
     * Perdida / bloqueada / dañada se dejan igual, aunque tengan destino.
     */
    public static function liberarTodasAsignadas(): int
    {
        return static::query()
            ->where('estado', self::ESTADO_ASIGNADA)
            ->update([
                'hijo_id' => null,
                'participante_id' => null,
                'equipaje_id' => null,
                'estado' => self::ESTADO_DISPONIBLE,
                'updated_at' => now(),
            ]);
    }
}
