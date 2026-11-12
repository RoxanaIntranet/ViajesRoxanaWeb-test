<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NfcEnvioProgramado extends Model
{
    public const ESTADO_PROGRAMADO = 'programado';

    public const ESTADO_PROCESANDO = 'procesando';

    public const ESTADO_ENVIADO = 'enviado';

    public const ESTADO_CANCELADO = 'cancelado';

    public const ESTADO_FALLO = 'fallo';

    protected $table = 'nfc_envios_programados';

    protected $fillable = [
        'grupo_id',
        'grupo_itinerario_id',
        'visibility',
        'alcance',
        'subgrupo_ids',
        'programado_para',
        'estado',
        'created_by',
        'enviados',
        'duplicados',
        'ausentes',
        'omitidos',
        'error',
        'procesado_at',
        'cancelado_at',
    ];

    protected $casts = [
        'subgrupo_ids' => 'array',
        'programado_para' => 'datetime',
        'procesado_at' => 'datetime',
        'cancelado_at' => 'datetime',
        'enviados' => 'integer',
        'duplicados' => 'integer',
        'ausentes' => 'integer',
        'omitidos' => 'integer',
    ];

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    public function itinerario(): BelongsTo
    {
        return $this->belongsTo(GrupoItinerario::class, 'grupo_itinerario_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
