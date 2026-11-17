<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Validation\ValidationException;

class PresenciaViaje extends Model
{
    protected $table = 'presencias_viaje';

    public const ASISTIO = 'asistio';

    public const NO_ASISTIO = 'no_asistio';

    public const FALTO = 'falto';

    public const SIN_CONFIRMAR = 'sin_confirmar';

    public const ESTADOS = [
        self::SIN_CONFIRMAR,
        self::ASISTIO,
        self::NO_ASISTIO,
        self::FALTO,
    ];

    protected $fillable = [
        'subgrupo_id',
        'hijo_id',
        'participante_id',
        'fecha',
        'estado',
        'user_id',
    ];

    protected $casts = [
        'fecha' => 'date',
    ];

    public function subgrupo(): BelongsTo
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function hijo(): BelongsTo
    {
        return $this->belongsTo(Hijo::class);
    }

    public function participante(): BelongsTo
    {
        return $this->belongsTo(Participante::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function actual(int $subgrupoId, ?int $hijoId, ?int $participanteId, ?string $fecha = null): ?self
    {
        $query = self::query()
            ->where('subgrupo_id', $subgrupoId)
            ->whereDate('fecha', $fecha ?? Carbon::today()->toDateString());

        if ($hijoId) {
            return $query->where('hijo_id', $hijoId)->first();
        }

        return $query->where('participante_id', $participanteId)->first();
    }

    /**
     * Guarda la presencia de hoy. `sin_confirmar` borra la fila para no dejar historial vacío.
     */
    public static function registrar(
        int $subgrupoId,
        ?int $hijoId,
        ?int $participanteId,
        string $estado,
        ?int $userId,
    ): ?self {
        if (($hijoId === null && $participanteId === null) || ($hijoId !== null && $participanteId !== null)) {
            throw ValidationException::withMessages([
                'presencia' => 'Indica al alumno vinculado o a la plaza pendiente, no a los dos.',
            ]);
        }

        if (! in_array($estado, self::ESTADOS, true)) {
            throw ValidationException::withMessages([
                'presencia' => 'El estado de presencia no es válido.',
            ]);
        }

        $fecha = Carbon::today()->toDateString();
        $clave = [
            'subgrupo_id' => $subgrupoId,
            'fecha' => $fecha,
            'hijo_id' => $hijoId,
            'participante_id' => $participanteId,
        ];

        if ($estado === self::SIN_CONFIRMAR) {
            self::query()->where($clave)->delete();

            return null;
        }

        return self::query()->updateOrCreate($clave, [
            'estado' => $estado,
            'user_id' => $userId,
        ]);
    }

    /**
     * Borra Asistió, No asistió y Faltó de hoy en este subgrupo.
     * La siguiente actividad del itinerario arma su propia lista.
     * No toca la ausencia de todo el viaje ni los días anteriores.
     */
    public static function limpiarDia(int $subgrupoId, ?string $fecha = null): int
    {
        return self::query()
            ->where('subgrupo_id', $subgrupoId)
            ->whereDate('fecha', $fecha ?? Carbon::today()->toDateString())
            ->delete();
    }

    /**
     * El escaneo de la pulsera del alumno confirma que asistió hoy.
     * No dice si va en el bus: el modo NFC solo encola el aviso del evento.
     * Sin subgrupo en curso, el WhatsApp sale igual y esta lista no cambia.
     */
    public static function marcarAsistioPorEscaneo(int $hijoId, ?int $userId): void
    {
        $subgrupoId = Hijo::query()->find($hijoId)?->subgrupoEnCursoHoyId();

        if (! $subgrupoId) {
            return;
        }

        self::registrar($subgrupoId, $hijoId, null, self::ASISTIO, $userId);
    }
}
