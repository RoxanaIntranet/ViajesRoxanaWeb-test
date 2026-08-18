<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ContactoEmergencia extends Model
{
    protected $table = 'contactos_emergencia';

    public const PARENTESCOS = [
        'Padre',
        'Madre',
        'Apoderado',
        'Tutor(a)',
        'Abuelo(a)',
        'Tío(a)',
        'Hermano(a)',
        'Otros',
    ];

    protected $fillable = [
        'hijo_id',
        'nombre',
        'parentesco',
        'telefono',
        'recibe_notificaciones',
        'es_principal',
    ];

    protected $casts = [
        'recibe_notificaciones' => 'boolean',
        'es_principal' => 'boolean',
    ];

    public function hijo(): BelongsTo
    {
        return $this->belongsTo(Hijo::class);
    }

    /**
     * Convierte el código numérico de users.parentesco a la etiqueta del contacto.
     */
    public static function parentescoDesdeUsuario(?int $parentesco): string
    {
        return match ($parentesco) {
            1 => 'Padre',
            2 => 'Madre',
            3 => 'Apoderado',
            4 => 'Tutor(a)',
            5 => 'Abuelo(a)',
            6 => 'Tío(a)',
            7 => 'Hermano(a)',
            default => 'Otros',
        };
    }
}
