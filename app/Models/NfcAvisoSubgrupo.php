<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NfcAvisoSubgrupo extends Model
{
    protected $table = 'nfc_avisos_subgrupo';

    public const VISIBILIDADES = ['child', 'luggage', 'internal'];

    protected $fillable = [
        'subgrupo_id',
        'grupo_id',
        'grupo_itinerario_id',
        'visibility',
        'user_id',
    ];

    public function subgrupo(): BelongsTo
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    public function itinerario(): BelongsTo
    {
        return $this->belongsTo(GrupoItinerario::class, 'grupo_itinerario_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
