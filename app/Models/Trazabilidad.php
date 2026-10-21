<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Trazabilidad extends Model
{
    protected static function booted(): void
    {
        static::addGlobalScope('real', fn ($query) => $query->where(fn ($query) => $query
            ->where('simulado', false)->orWhereNull('simulado')));
    }

    protected $table = 'trazabilidad';

    protected $fillable = [
        'paquete_id',
        'grupo_id',
        'subgrupo_id',
        'hijo_id',
        'descripcion',
        'simulado',
        'latitud',
        'longitud',
    ];

    protected $casts = [
        'simulado' => 'boolean',
        'latitud' => 'float',
        'longitud' => 'float',
    ];

    public function paquete()
    {
        return $this->belongsTo(Paquete::class);
    }

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function subgrupo()
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }
}
