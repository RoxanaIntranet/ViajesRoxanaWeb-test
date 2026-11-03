<?php

namespace App\Models;

use App\Services\AutorizacionTexto;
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
     * Frases fijas de la pantalla y del PDF. No las escribe el administrador:
     * si cambian, el padre tiene que volver a verlas antes de confirmar.
     */
    public const DECLARACION = 'Declaro haber revisado la información de la actividad y sus condiciones.';

    public const CASILLA = 'He leído las condiciones de la actividad.';

    /**
     * Estos textos forman la versión que el padre lee.
     * Si cambia cualquiera, la respuesta anterior no cubre el texto nuevo.
     * En el detalle, una negrita o un título también cuentan como cambio.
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
            $valor = trim((string) ($campos[$campo] ?? ''));

            // Misma limpieza que al guardar. Así un texto plano y su HTML
            // equivalente no abren una versión nueva; una negrita sí.
            if ($campo === 'detalle') {
                $valor = AutorizacionTexto::canonical($valor);
            }

            $partes[] = $valor;
        }

        return hash('sha256', implode("\n---\n", $partes));
    }
}
