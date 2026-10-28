<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AvisoProgramado extends Model
{
    public const ESTADO_PROGRAMADO = 'programado';
    public const ESTADO_PROCESANDO = 'procesando';
    public const ESTADO_ENVIADO = 'enviado';
    public const ESTADO_CANCELADO = 'cancelado';
    public const ESTADO_FALLO = 'fallo';

    protected $table = 'avisos_programados';

    protected $fillable = [
        'grupo_id', 'subgrupo_id', 'created_by', 'mensaje', 'url_mapa',
        'programado_para', 'estado', 'destinatarios_count', 'procesado_at',
        'cancelado_at', 'error',
    ];

    protected $casts = [
        'programado_para' => 'datetime',
        'procesado_at' => 'datetime',
        'cancelado_at' => 'datetime',
        'destinatarios_count' => 'integer',
    ];

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function subgrupo()
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
