<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutorizacionOtp extends Model
{
    protected $table = 'autorizacion_otps';

    protected $fillable = [
        'user_id',
        'autorizacion_respuesta_id',
        'code_hash',
        'channel',
        'attempts',
        'expires_at',
    ];

    protected $casts = [
        'attempts' => 'integer',
        'expires_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function respuesta(): BelongsTo
    {
        return $this->belongsTo(AutorizacionRespuesta::class, 'autorizacion_respuesta_id');
    }
}
