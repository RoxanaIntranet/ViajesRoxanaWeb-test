<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class VisorGps extends Model
{
    protected $table = 'visores_gps';

    protected $fillable = [
        'nombre', 'token', 'destino', 'grupo_id', 'subgrupo_id', 'url_origen', 'updated_by',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $visor) {
            $visor->token ??= Str::random(40);
        });
    }

    public function getRouteKeyName(): string
    {
        return 'token';
    }

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function subgrupo()
    {
        return $this->belongsTo(Subgrupo::class);
    }

    public function updatedBy()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
