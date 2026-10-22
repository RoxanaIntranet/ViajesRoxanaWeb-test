<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class NfcMode extends Model
{
    public const TYPES = ['arrival', 'departure', 'custom'];

    public const COLORS = ['red', 'green', 'orange'];

    protected $fillable = [
        'event_group_id',
        'name',
        'visibility',
        'sort_order',
        'type',
        'message',
        'color',
        'is_active',
        'created_by',
        'activated_at',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'is_active' => 'boolean',
        'activated_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (NfcMode $mode) {
            if ($mode->event_group_id || ! Schema::hasTable('nfc_event_groups')) {
                return;
            }

            $mode->event_group_id = NfcEventGroup::query()->orderBy('sort_order')->value('id');
        });
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scans()
    {
        return $this->hasMany(NfcModeScan::class);
    }

    public function eventGroup()
    {
        return $this->belongsTo(NfcEventGroup::class, 'event_group_id');
    }
}
