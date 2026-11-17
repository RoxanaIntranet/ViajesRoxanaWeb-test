<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GrupoItinerario extends Model
{
    protected $table = 'grupo_itinerarios';

    public const VISIBILIDADES = ['child', 'luggage', 'internal'];

    protected $fillable = [
        'grupo_id',
        'fecha',
        'hora',
        'titulo',
        'mensaje',
        'visibility',
        'usar_plantilla',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
        'usar_plantilla' => 'boolean',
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

    /**
     * Título que ve el padre. Si un mensaje viejo no tiene título,
     * se usa el inicio del WhatsApp para no dejar el punto en blanco.
     */
    public function tituloVisible(): string
    {
        $titulo = trim((string) $this->titulo);
        if ($titulo !== '') {
            return $titulo;
        }

        $texto = trim(preg_replace('/\s+/', ' ', (string) $this->mensaje) ?? '');
        if (mb_strlen($texto) > 80) {
            $texto = mb_substr($texto, 0, 77).'…';
        }

        return $texto;
    }

    /**
     * Nombre de la tarjeta de modos: la hora y el título, no el WhatsApp completo.
     */
    public function etiquetaCorta(): string
    {
        return trim($this->horaCorta().' · '.$this->tituloVisible(), ' ·');
    }

    public function minutos(): int
    {
        $hora = $this->horaCorta();
        if (! preg_match('/^(\d{1,2}):(\d{2})$/', $hora, $partes)) {
            return 0;
        }

        return ((int) $partes[1]) * 60 + (int) $partes[2];
    }

    /**
     * Un comunicado marca false. Si la columna no vino en la consulta, se conserva la plantilla.
     */
    public function usaPlantilla(): bool
    {
        return $this->usar_plantilla !== false;
    }

    public function toListado(): array
    {
        return [
            'id' => $this->id,
            'fecha' => $this->fecha?->toDateString(),
            'hora' => $this->horaCorta(),
            'titulo' => $this->tituloVisible(),
            'mensaje' => $this->mensaje,
            'visibility' => $this->visibility ?: 'child',
            'usar_plantilla' => $this->usaPlantilla(),
        ];
    }
}
