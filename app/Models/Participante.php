<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
    ];

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    public function paquete(): BelongsTo
    {
        return $this->belongsTo(Paquete::class);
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

    public function scopePendientes($query)
    {
        return $query->where('estado', self::ESTADO_PENDIENTE);
    }

    public function scopeVinculados($query)
    {
        return $query->where('estado', self::ESTADO_VINCULADO);
    }

    /**
     * Al borrar el hijo, la plaza del padrón vuelve a pendiente.
     * El registro del grupo se conserva para que se pueda volver a vincular.
     */
    public static function liberarPorHijo(int $hijoId): void
    {
        static::query()->where('hijo_id', $hijoId)->update([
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
