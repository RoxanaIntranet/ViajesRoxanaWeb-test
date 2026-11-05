<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutorizacionRespuesta extends Model
{
    protected $table = 'autorizacion_respuestas';

    public const PENDIENTE = 'pendiente';

    public const AUTORIZADO = 'autorizado';

    public const NO_AUTORIZADO = 'no_autorizado';

    protected $fillable = [
        'autorizacion_id',
        'autorizacion_version_id',
        'hijo_id',
        'inscripcion_id',
        'user_id',
        'nombre_hijo',
        'documento_hijo',
        'nombre_padre',
        'parentesco',
        'estado',
        'leyo_at',
        'anexo_visto_at',
        'confirmado_at',
        'canal',
        'ip',
        'user_agent',
        'pdf_path',
        'codigo',
        'aviso_enviado_at',
    ];

    protected $casts = [
        'leyo_at' => 'datetime',
        'anexo_visto_at' => 'datetime',
        'confirmado_at' => 'datetime',
        'aviso_enviado_at' => 'datetime',
    ];

    public function autorizacion(): BelongsTo
    {
        return $this->belongsTo(Autorizacion::class);
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(AutorizacionVersion::class, 'autorizacion_version_id');
    }

    public function hijo(): BelongsTo
    {
        return $this->belongsTo(Hijo::class);
    }

    public function inscripcion(): BelongsTo
    {
        return $this->belongsTo(Inscripcion::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function etiquetaRespuesta(): string
    {
        $frases = Autorizacion::frases($this->version?->finalidad, filled($this->version?->anexo_sha256));

        return match ($this->estado) {
            self::AUTORIZADO => $frases['badge_si'],
            self::NO_AUTORIZADO => $frases['badge_no'],
            default => 'Pendiente',
        };
    }
}
