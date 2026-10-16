<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NfcMode extends Model
{
    public const TYPES = ['arrival', 'departure', 'custom'];

    public const COLORS = ['red', 'green', 'orange'];

    protected $fillable = [
        'name',
        'type',
        'message',
        'color',
        'is_active',
        'created_by',
        'activated_at',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'activated_at' => 'datetime',
    ];

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scans()
    {
        return $this->hasMany(NfcModeScan::class);
    }
}
