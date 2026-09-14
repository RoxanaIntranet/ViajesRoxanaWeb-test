<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GrupoItinerario extends Model
{
    protected $table = 'grupo_itinerarios';

    protected $fillable = [
        'grupo_id',
        'fecha',
        'hora',
        'mensaje',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
    ];

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    /**
     * Hora en H:i para el input type="time" y la lista.
     * MySQL TIME llega como "06:00:00"; no se castea a datetime para evitar zona horaria.
     */
    public function horaCorta(): string
    {
        $hora = (string) $this->hora;

        return strlen($hora) >= 5 ? substr($hora, 0, 5) : $hora;
    }

    public function toListado(): array
    {
        return [
            'id' => $this->id,
            'fecha' => $this->fecha?->toDateString(),
            'hora' => $this->horaCorta(),
            'mensaje' => $this->mensaje,
        ];
    }
}
