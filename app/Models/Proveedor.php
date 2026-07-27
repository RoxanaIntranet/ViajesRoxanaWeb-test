<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Proveedor extends Model
{
    use HasFactory;

    public const TIPO_BUS = 'bus';
    public const TIPO_AEROLINEA = 'aerolinea';

    public const TIPOS = [
        self::TIPO_BUS => 'Bus',
        self::TIPO_AEROLINEA => 'Aerolínea',
    ];

    protected $table = 'proveedores';

    protected $fillable = [
        'nombre',
        'tipo',
        'activo',
    ];

    protected $casts = [
        'activo' => 'boolean',
    ];

    public function pagos()
    {
        return $this->hasMany(Pago::class);
    }

    public function scopeActivos($query)
    {
        return $query->where('activo', true);
    }
}
