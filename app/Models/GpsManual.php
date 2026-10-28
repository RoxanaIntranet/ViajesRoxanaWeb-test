<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class GpsManual extends Model
{
    public const ICONOS = [
        'pin' => '📍',
        'bus' => '🚌',
        'hotel' => '🏨',
        'plane' => '✈️',
        'activity' => '⭐',
    ];
    protected $table = 'gps_manuales';

    protected $fillable = ['nombre', 'icono', 'token', 'latitud', 'longitud', 'updated_by'];

    protected $casts = [
        'latitud' => 'float',
        'longitud' => 'float',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $gps) {
            $gps->token ??= Str::random(40);
        });
    }

    public function getRouteKeyName(): string
    {
        return 'token';
    }

    public function updatedBy()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
