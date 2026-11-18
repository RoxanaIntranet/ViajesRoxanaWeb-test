<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Participante extends Model
{
    public const ESTADO_PENDIENTE = 'pendiente';

    public const ESTADO_VINCULADO = 'vinculado';

    public const ESTADO_CANCELADO = 'cancelado';

    public const GENERO_MASCULINO = 'masculino';

    public const GENERO_FEMENINO = 'femenino';

    public const GENERO_OTRO = 'otro';

    protected $fillable = [
        'grupo_id',
        'paquete_id',
        'subgrupo_id',
        'habitacion',
        'pulsera_puesta',
        'pulsera_puesta_at',
        'doc_tipo',
        'doc_numero',
        'nombres',
        'fecha_nacimiento',
        'grado',
        'seccion',
        'genero',
        'pasaporte',
        'estado',
        'hijo_id',
        'usuario_id',
        'inscripcion_id',
        'vinculado_at',
    ];

    protected $casts = [
        'fecha_nacimiento' => 'date:Y-m-d',
        'vinculado_at' => 'datetime',
        'pulsera_puesta' => 'boolean',
        'pulsera_puesta_at' => 'datetime',
    ];

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    public function paquete(): BelongsTo
    {
        return $this->belongsTo(Paquete::class);
    }

    public function subgrupo(): BelongsTo
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function getSubgrupoOperativoAttribute(): ?Subgrupo
    {
        // Vinculada la plaza, la inscripción es la fuente de verdad; antes lo es el padrón.
        return $this->estado === self::ESTADO_VINCULADO
            ? $this->inscripcion?->subgrupo
            : $this->subgrupo;
    }

    public function hijo(): BelongsTo
    {
        return $this->belongsTo(Hijo::class);
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function inscripcion(): BelongsTo
    {
        return $this->belongsTo(Inscripcion::class);
    }

    public function pulseraNfc(): HasOne
    {
        return $this->hasOne(PulseraNfc::class)
            ->where('tipo', PulseraNfc::TIPO_ALUMNO);
    }

    public function pulserasMaleta(): HasMany
    {
        return $this->hasMany(PulseraNfc::class)
            ->where('tipo', PulseraNfc::TIPO_MALETA);
    }

    public function scopePendientes($query)
    {
        return $query->where('estado', self::ESTADO_PENDIENTE);
    }

    public function scopeVinculados($query)
    {
        return $query->where('estado', self::ESTADO_VINCULADO);
    }

    protected static function booted(): void
    {
        static::deleting(function (Participante $participante) {
            // Una plaza eliminada no debe dejar una pulsera asignada sin destino.
            PulseraNfc::query()->where('participante_id', $participante->id)->update([
                'participante_id' => null,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
            ]);
        });
    }

    /**
     * Al borrar el hijo, la plaza del padrón vuelve a pendiente.
     * El registro del grupo se conserva para que se pueda volver a vincular.
     */
    public static function liberarPorHijo(int $hijoId): void
    {
        $participante = static::query()->where('hijo_id', $hijoId)->first();

        if (! $participante) {
            return;
        }

        // Si la ficha familiar se elimina, la operación preparada vuelve al padrón.
        $pulseras = PulseraNfc::query()->where('hijo_id', $hijoId)->orderBy('id')->get();
        $pulseraOperativa = $pulseras->shift();

        if ($pulseraOperativa) {
            $pulseraOperativa->update([
                'hijo_id' => null,
                'participante_id' => $participante->id,
                'estado' => PulseraNfc::ESTADO_ASIGNADA,
            ]);
        }

        if ($pulseras->isNotEmpty()) {
            PulseraNfc::query()->whereKey($pulseras->modelKeys())->update([
                'hijo_id' => null,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
            ]);
        }

        $participante->update([
            'estado' => self::ESTADO_PENDIENTE,
            'hijo_id' => null,
            'usuario_id' => null,
            'inscripcion_id' => null,
            'vinculado_at' => null,
        ]);
    }

    /**
     * Campos escolares que se copian al hijo al confirmar la vinculación.
     * Si el padrón no tiene fecha, se usa la que indicó el padre.
     */
    public function datosParaHijo(?string $fechaNacimientoPadre = null): array
    {
        return [
            'nombres' => $this->nombres,
            'doc_tipo' => $this->doc_tipo,
            'doc_numero' => $this->doc_numero,
            'fecha_nacimiento' => $this->fecha_nacimiento ?? $fechaNacimientoPadre,
            'genero' => $this->genero,
            'grado' => $this->grado,
            'seccion' => $this->seccion,
            'pasaporte' => $this->pasaporte,
        ];
    }
}
