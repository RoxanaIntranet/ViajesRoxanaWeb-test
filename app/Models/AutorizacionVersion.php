<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AutorizacionVersion extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'autorizacion_versiones';

    protected $fillable = [
        'autorizacion_id',
        'numero',
        'finalidad',
        'titulo',
        'detalle',
        'si_no_autoriza',
        'anexo_path',
        'anexo_nombre',
        'anexo_sha256',
        'contenido_hash',
    ];

    protected $casts = [
        'numero' => 'integer',
        'created_at' => 'datetime',
    ];

    public function autorizacion(): BelongsTo
    {
        return $this->belongsTo(Autorizacion::class);
    }

    public function respuestas(): HasMany
    {
        return $this->hasMany(AutorizacionRespuesta::class);
    }
}
