<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Subgrupo extends Model
{
    use HasFactory;

    protected $table = 'subgrupos';

    protected $fillable = [
        'grupo_id',
        'tc_id',
        'encargado_id',
        'nombre',
        'descripcion',
        'tipo_encargado_principal',
        'nombre_encargado_principal',
        'celular_encargado_principal',
        'email_encargado_principal',
        'tipo_encargado_secundario',
        'nombre_encargado_secundario',
        'celular_encargado_secundario',
        'email_encargado_secundario',
        'capacidad_maxima',
        'activo',
        'observaciones',
        'url_mapa',
        'gps_activo',
    ];

    protected $casts = [
        'gps_activo' => 'boolean',
        'activo' => 'boolean',
        'capacidad_maxima' => 'integer',
    ];

    public function avisoNfc()
    {
        return $this->hasOne(NfcAvisoSubgrupo::class);
    }

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function encargado() { return $this->belongsTo(User::class, 'encargado_id'); }
    public function tc()
    {
        return $this->belongsTo(User::class, 'tc_id');
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class);
    }

    public function participantesPendientes()
    {
        return $this->hasMany(Participante::class)
            ->where('estado', Participante::ESTADO_PENDIENTE);
    }

    public function trazabilidades()
    {
        return $this->hasMany(Trazabilidad::class);
    }

    public function hijos()
    {
        return $this->hasManyThrough(Hijo::class, Inscripcion::class, 'subgrupo_id', 'id', 'id', 'hijo_id');
    }

    public function scopeActivos($query)
    {
        return $query->where('activo', true);
    }

    public function scopeConViajeEnCursoHoy($query)
    {
        return $query->where('activo', true)->whereHas('grupo', function ($grupo) {
            $grupo->whereDate('fecha_inicio', '<=', Carbon::today())
                ->whereDate('fecha_fin', '>=', Carbon::today());
        });
    }

    public function viajeEnCursoHoy(): bool
    {
        if (! $this->activo) {
            return false;
        }

        $this->loadMissing('grupo:id,fecha_inicio,fecha_fin');
        $inicio = $this->grupo?->fecha_inicio;
        $fin = $this->grupo?->fecha_fin;

        if (! $inicio || ! $fin) {
            return false;
        }

        $hoy = Carbon::today();

        return Carbon::parse($inicio)->startOfDay()->lte($hoy)
            && Carbon::parse($fin)->endOfDay()->gte($hoy);
    }

    public function scopeConCapacidad($query)
    {
        return $query->whereRaw(
            '((SELECT COUNT(*) FROM inscripciones WHERE subgrupo_id = subgrupos.id)
            + (SELECT COUNT(*) FROM participantes WHERE subgrupo_id = subgrupos.id AND estado = ?)) < capacidad_maxima',
            [Participante::ESTADO_PENDIENTE]
        );
    }

    public function getInscripcionesCountAttribute()
    {
        return $this->inscripciones()->count();
    }

    public function getCapacidadDisponibleAttribute()
    {
        return max(0, $this->capacidad_maxima - $this->ocupacionOperativa());
    }

    public function tieneCapacidad()
    {
        return $this->ocupacionOperativa() < $this->capacidad_maxima;
    }

    /**
     * Vinculados cuentan desde inscripciones y pendientes desde el padrón.
     * Así una vinculación nunca consume dos cupos.
     */
    public function ocupacionOperativa(): int
    {
        return $this->inscripciones()->count() + $this->participantesPendientes()->count();
    }

    public function getEncargadoPrincipalCompletoAttribute()
    {
        return [
            'tipo' => $this->tipo_encargado_principal,
            'nombre' => $this->nombre_encargado_principal,
            'celular' => $this->celular_encargado_principal,
            'email' => $this->email_encargado_principal,
        ];
    }

    public function getEncargadoSecundarioCompletoAttribute()
    {
        if (! $this->nombre_encargado_secundario) {
            return null;
        }

        return [
            'tipo' => $this->tipo_encargado_secundario,
            'nombre' => $this->nombre_encargado_secundario,
            'celular' => $this->celular_encargado_secundario,
            'email' => $this->email_encargado_secundario,
        ];
    }
}
