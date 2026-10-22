<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NfcEventGroup extends Model
{
    protected $fillable = [
        'name',
        'sort_order',
        'created_by',
    ];

    protected $casts = [
        'sort_order' => 'integer',
    ];

    public function modes()
    {
        return $this->hasMany(NfcMode::class, 'event_group_id')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
