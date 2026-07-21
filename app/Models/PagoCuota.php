<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PagoCuota extends Model
{
    use HasFactory;

    protected $table = 'pago_cuotas';

    protected $fillable = [
        'pago_id',
        'fecha',
        'monto',
        'descripcion',
        'created_by',
    ];

    protected $casts = [
        'pago_id' => 'integer',
        'fecha' => 'date:Y-m-d',
        'monto' => 'decimal:2',
        'created_by' => 'integer',
    ];

    public function pago()
    {
        return $this->belongsTo(Pago::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
