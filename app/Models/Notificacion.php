<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Notificacion extends Model
{
    protected $table = 'notificaciones';
    
    protected $fillable = [
        'hijo_id',
        'user_id',
        'mensaje',
        'celular',
        'estado',
        'contexto',
        'destinatario',
        'subgrupo_id',
        'hijos_ids',
    ];

    protected $casts = [
        'estado' => 'string',
        'hijos_ids' => 'array',
    ];

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function subgrupo()
    {
        return $this->belongsTo(Subgrupo::class);
    }
}
