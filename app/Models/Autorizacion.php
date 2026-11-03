<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Autorizacion extends Model
{
    protected $table = 'autorizaciones';

    public const BORRADOR = 'borrador';

    public const PUBLICADA = 'publicada';

    public const CERRADA = 'cerrada';

    /**
     * Estos textos forman la versión que el padre lee.
     * Si cambia cualquiera, la respuesta anterior no cubre el texto nuevo.
     */
    public const CAMPOS_TEXTO = [
        'titulo',
        'detalle',
        'si_no_autoriza',
    ];

    protected $fillable = [
        'grupo_id',
        'titulo',
        'detalle',
        'si_no_autoriza',
        'fecha_limite',
        'estado',
        'version_actual',
        'created_by',
    ];

    protected $casts = [
        'fecha_limite' => 'datetime',
        'version_actual' => 'integer',
    ];

    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    public function creador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function subgrupos(): BelongsToMany
    {
        return $this->belongsToMany(Subgrupo::class, 'autorizacion_subgrupo');
    }

    public function versiones(): HasMany
    {
        return $this->hasMany(AutorizacionVersion::class);
    }

    public function respuestas(): HasMany
    {
        return $this->hasMany(AutorizacionRespuesta::class);
    }

    public static function hashContenido(array $campos): string
    {
        $partes = [];

        foreach (self::CAMPOS_TEXTO as $campo) {
            $partes[] = trim((string) ($campos[$campo] ?? ''));
        }

        return hash('sha256', implode("\n---\n", $partes));
    }
}
