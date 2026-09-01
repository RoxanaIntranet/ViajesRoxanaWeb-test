<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Grupo extends Model
{
    protected $table = 'grupos';
    
    protected $fillable = [
        'paquete_id',
        'doctor_id',
        'nombre',
        'codigo',
        'codigo_vuelo',
        'aerolinea',
        'fecha_inicio',
        'fecha_fin',
        'capacidad',
        'activo',
        'ver_fichas',
        'documentos_links'
    ];

    protected $casts = [
        'activo' => 'boolean',
        'ver_fichas' => 'boolean',
        'capacidad' => 'integer',
        'fecha_inicio' => 'date:Y-m-d',
        'fecha_fin' => 'date:Y-m-d',
        'documentos_links' => 'array'
    ];

    protected $attributes = [
        'ver_fichas' => true,
    ];

    /**
     * Nombres Lucide permitidos en documentos_links[].icono.
     * Cada item guarda titulo, icono, path (storage privado) y nombre_original.
     * Debe coincidir con DOCUMENTO_ICONOS en resources/js/utils/documentoIcons.js.
     */
    public const DOCUMENTO_ICONOS = [
        'FileText',
        'FileDown',
        'ClipboardList',
        'Luggage',
        'Briefcase',
        'Route',
        'MapPin',
        'Navigation',
        'Plane',
        'ShieldCheck',
        'HeartPulse',
        'IdCard',
        'BookOpen',
        'Calendar',
        'Hotel',
        'Ticket',
        'Users',
        'Phone',
        'Wallet',
        'AlertTriangle',
    ];

    public function paquete()
    {
        return $this->belongsTo(Paquete::class);
    }

    public function doctor()
    {
        return $this->belongsTo(User::class,'doctor_id');
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class);
    }

    public function trazabilidades()
    {
        return $this->hasMany(Trazabilidad::class);
    }

    public function subgrupos()
    {
        return $this->hasMany(Subgrupo::class);
    }

    public function pagos()
    {
        return $this->hasMany(Pago::class);
    }

    public function participantes()
    {
        return $this->hasMany(Participante::class);
    }

    public function scopeActivos($query)
    {
        return $query->where('activo', true);
    }

    /**
     * Suma de cupos ya reservados en subgrupos.
     * En edición se excluye el subgrupo actual para no contarlo dos veces.
     */
    public function capacidadAsignadaASubgrupos(?int $exceptoSubgrupoId = null): int
    {
        $query = $this->subgrupos();

        if ($exceptoSubgrupoId !== null) {
            $query->whereKeyNot($exceptoSubgrupoId);
        }

        return (int) $query->sum('capacidad_maxima');
    }

    /**
     * Cupos que aún se pueden repartir en subgrupos.
     * Null = el grupo no tiene tope de capacidad.
     */
    public function capacidadDisponibleParaSubgrupos(?int $exceptoSubgrupoId = null): ?int
    {
        if ($this->capacidad === null || $this->capacidad < 1) {
            return null;
        }

        return max(0, $this->capacidad - $this->capacidadAsignadaASubgrupos($exceptoSubgrupoId));
    }

    /**
     * La suma de capacidades de los subgrupos no puede superar la del grupo.
     */
    public function permiteCapacidadSubgrupo(int $capacidadMaxima, ?int $exceptoSubgrupoId = null): bool
    {
        if ($capacidadMaxima < 1) {
            return false;
        }

        $disponible = $this->capacidadDisponibleParaSubgrupos($exceptoSubgrupoId);

        if ($disponible === null) {
            return true;
        }

        return $capacidadMaxima <= $disponible;
    }
}
