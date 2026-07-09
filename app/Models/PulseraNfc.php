<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PulseraNfc extends Model
{
    use HasFactory;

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

    protected $fillable = [
        'hijo_id',
        'nombre',
        'token',
        'estado',
    ];

    protected $casts = [
        'hijo_id' => 'integer',
        'estado' => 'integer',
    ];

    protected $appends = [
        'url_publica',
    ];

    public function getUrlPublicaAttribute(): string
    {
        return route('ficha-publica.show', ['token' => $this->token]);
    }

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }
}
