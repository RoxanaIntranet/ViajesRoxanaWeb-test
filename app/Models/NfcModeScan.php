<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NfcModeScan extends Model
{
    public const STATUS_QUEUED = 'queued';

    public const STATUS_RECORDED = 'recorded';

    public const STATUS_SKIPPED_ACTIVITY = 'skipped_activity';

    public const STATUS_ABSENT_TRIP = 'absent_trip';

    protected $fillable = [
        'nfc_mode_id',
        'grupo_itinerario_id',
        'pulsera_nfc_id',
        'hijo_id',
        'grupo_id',
        'visibility',
        'checkpoint_name',
        'scanned_by',
        'status',
        'recipients',
        'detail',
    ];

    public function mode()
    {
        return $this->belongsTo(NfcMode::class, 'nfc_mode_id');
    }

    public function itinerario()
    {
        return $this->belongsTo(GrupoItinerario::class, 'grupo_itinerario_id');
    }

    public function pulsera()
    {
        return $this->belongsTo(PulseraNfc::class, 'pulsera_nfc_id');
    }

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }

    public function scanner()
    {
        return $this->belongsTo(User::class, 'scanned_by');
    }
}
