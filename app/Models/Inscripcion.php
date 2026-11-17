<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Inscripcion extends Model
{
    public const ASISTE_VIAJE = 'attending';

    public const NO_ASISTE_VIAJE = 'absent_trip';

    protected $table = 'inscripciones';
    
    protected $fillable = [
        'hijo_id',
        'paquete_id',
        'grupo_id',
        'subgrupo_id',
        'habitacion',
        'pulsera_puesta',
        'pulsera_puesta_at',
        'usuario_id',
        'confirmado',
        'trip_attendance_status',
        'trip_absent_at',
    ];

    protected $casts = [
        'confirmado' => 'boolean',
        'trip_absent_at' => 'datetime',
        'pulsera_puesta' => 'boolean',
        'pulsera_puesta_at' => 'datetime',
    ];

    protected $attributes = [
        'trip_attendance_status' => self::ASISTE_VIAJE,
    ];

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }

    public function paquete()
    {
        return $this->belongsTo(Paquete::class);
    }

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function subgrupo()
    {
        return $this->belongsTo(Subgrupo::class);
    }
}
