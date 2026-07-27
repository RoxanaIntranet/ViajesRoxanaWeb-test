<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Pago extends Model
{
    use HasFactory;

    public const ESTADO_PAGADO = 1;
    public const ESTADO_NO_PAGADO = 2;

    public const ESTADOS = [
        self::ESTADO_PAGADO => 'Pagado',
        self::ESTADO_NO_PAGADO => 'No pagado',
    ];

    public const TIPO_PROVEEDOR_BUS = 'bus';
    public const TIPO_PROVEEDOR_AEROLINEA = 'aerolinea';

    public const TIPOS_PROVEEDOR = [
        self::TIPO_PROVEEDOR_BUS => 'Bus',
        self::TIPO_PROVEEDOR_AEROLINEA => 'Aerolínea',
    ];

    public const PRIORIDAD_ALTA = 'alta';
    public const PRIORIDAD_MEDIA = 'media';
    public const PRIORIDAD_BAJA = 'baja';

    public const PRIORIDADES = [
        self::PRIORIDAD_ALTA => 'Alta',
        self::PRIORIDAD_MEDIA => 'Media',
        self::PRIORIDAD_BAJA => 'Baja',
    ];

    protected $table = 'pagos';

    protected $fillable = [
        'grupo_id',
        'proveedor_id',
        'usuario_asignado_id',
        'numero_cuota',
        'prioridad',
        'estado',
        'monto',
        'moneda',
        'fecha_vencimiento',
        'observaciones',
        'nombre_banco',
        'voucher_path',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'grupo_id' => 'integer',
        'proveedor_id' => 'integer',
        'usuario_asignado_id' => 'integer',
        'numero_cuota' => 'integer',
        'estado' => 'integer',
        'monto' => 'decimal:2',
        'fecha_vencimiento' => 'date:Y-m-d',
        'created_by' => 'integer',
        'updated_by' => 'integer',
    ];

    public function grupo()
    {
        return $this->belongsTo(Grupo::class);
    }

    public function proveedor()
    {
        return $this->belongsTo(Proveedor::class);
    }

    public function usuarioAsignado()
    {
        return $this->belongsTo(User::class, 'usuario_asignado_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function cuotas()
    {
        return $this->hasMany(PagoCuota::class)->orderByDesc('fecha');
    }

    public function totalPagado(): float
    {
        return (float) $this->cuotas()->sum('monto');
    }

    /**
     * Sincroniza el estado del pago según la suma de cuotas registradas.
     */
    public function syncEstadoFromCuotas(): void
    {
        $estado = $this->totalPagado() >= (float) $this->monto
            ? self::ESTADO_PAGADO
            : self::ESTADO_NO_PAGADO;

        if ((int) $this->estado !== $estado) {
            $this->update(['estado' => $estado]);
        }
    }

    /**
     * Calcula la prioridad según los días restantes hasta el vencimiento.
     * - Más de 4 días: baja
     * - Entre 3 y 4 días (inclusive): media
     * - 2 días o menos (incluye vencido): alta
     */
    public static function calcularPrioridad($fechaVencimiento): string
    {
        $vencimiento = Carbon::parse($fechaVencimiento)->startOfDay();
        $hoy = now()->startOfDay();
        $diasRestantes = $hoy->diffInDays($vencimiento, false);

        if ($diasRestantes <= 2) {
            return self::PRIORIDAD_ALTA;
        }

        if ($diasRestantes <= 4) {
            return self::PRIORIDAD_MEDIA;
        }

        return self::PRIORIDAD_BAJA;
    }

    public function scopeWherePrioridad($query, string $prioridad)
    {
        $hoy = now()->startOfDay();

        return match ($prioridad) {
            self::PRIORIDAD_ALTA => $query->whereDate('fecha_vencimiento', '<=', $hoy->copy()->addDays(2)),
            self::PRIORIDAD_MEDIA => $query
                ->whereDate('fecha_vencimiento', '>', $hoy->copy()->addDays(2))
                ->whereDate('fecha_vencimiento', '<=', $hoy->copy()->addDays(4)),
            self::PRIORIDAD_BAJA => $query->whereDate('fecha_vencimiento', '>', $hoy->copy()->addDays(4)),
            default => $query,
        };
    }
}
