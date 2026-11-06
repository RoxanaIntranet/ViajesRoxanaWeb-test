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

    /** El padre autoriza que su hijo participe en una actividad. */
    public const PARTICIPACION = 'participacion';

    /** El padre da conformidad a un documento, por ejemplo un acta ya firmada por el grupo. */
    public const CONFORMIDAD = 'conformidad';

    /**
     * El padre acepta eliminar su cuenta y la de su hijo por privacidad.
     * No es un sí o un no de una actividad: solo lee un mensaje y confirma.
     */
    public const ELIMINAR_CUENTA = 'eliminar_cuenta';

    /**
     * Frases fijas de una actividad sin documento. No las escribe el administrador:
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
        'finalidad',
        'titulo',
        'detalle',
        'si_no_autoriza',
        'anexo_path',
        'anexo_nombre',
        'anexo_sha256',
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

        // El archivo entra en la huella. Otro PDF, aunque el texto corto no cambie, pide otra respuesta.
        $partes[] = self::normalizarFinalidad($campos['finalidad'] ?? null);
        $partes[] = strtolower(trim((string) ($campos['anexo_sha256'] ?? '')));

        return hash('sha256', implode("\n---\n", $partes));
    }

    public static function normalizarFinalidad(?string $finalidad): string
    {
        return match ($finalidad) {
            self::CONFORMIDAD => self::CONFORMIDAD,
            self::ELIMINAR_CUENTA => self::ELIMINAR_CUENTA,
            default => self::PARTICIPACION,
        };
    }

    /**
     * Frases que el padre ve y que el comprobante repite. Dependen de si autoriza
     * una actividad, da conformidad o acepta eliminar la cuenta, y de si hay un PDF.
     *
     * En eliminar cuenta, {apoderado} y {hijo} se cambian por los nombres reales.
     * Esos textos se editan aquí.
     *
     * @return array{declaracion: string, casilla: string, si: string, no: string, titulo_texto: string, titulo_bloque: string, si_no: string, badge_si: string, badge_no: string, elige: string, confirmacion: string, boton_confirmar: string, guardado: string}
     */
    public static function frases(?string $finalidad, bool $conAnexo = false): array
    {
        if (self::normalizarFinalidad($finalidad) === self::ELIMINAR_CUENTA) {
            return [
                'declaracion' => 'Declaro que pido eliminar mi cuenta y la de mi hijo por privacidad.',
                'casilla' => 'Entiendo que se elimina mi cuenta y la de mi hijo.',
                'si' => 'Sí, aceptar eliminar cuenta',
                'no' => '',
                'titulo_texto' => 'Mensaje',
                'titulo_bloque' => 'Eliminar cuenta',
                'si_no' => '',
                'badge_si' => 'Aceptó eliminar la cuenta',
                'badge_no' => 'No aceptó',
                'elige' => 'Acepta eliminar la cuenta para continuar.',
                'confirmacion' => 'Confirmas eliminar la cuenta de {apoderado} y los datos de {hijo}.',
                'boton_confirmar' => 'Confirmar eliminación',
                'guardado' => 'Quedó registrada tu aceptación para eliminar la cuenta.',
            ];
        }

        if (self::normalizarFinalidad($finalidad) === self::CONFORMIDAD) {
            $base = [
                'si' => 'Doy mi conformidad',
                'no' => 'No doy mi conformidad',
                'titulo_texto' => 'Qué estás confirmando',
                'titulo_bloque' => 'Conformidad del apoderado',
                'si_no' => 'Si no das conformidad',
                'badge_si' => 'Conforme',
                'badge_no' => 'No conforme',
                'elige' => 'Elige si das conformidad o no.',
                'confirmacion' => '',
                'boton_confirmar' => 'Confirmar respuesta',
                'guardado' => 'Tu respuesta quedó registrada.',
            ];

            if ($conAnexo) {
                return $base + [
                    'declaracion' => 'Declaro haber revisado el texto y el documento adjunto.',
                    'casilla' => 'He leído el texto y abrí el documento.',
                ];
            }

            return $base + [
                'declaracion' => 'Declaro haber revisado la información que se me muestra.',
                'casilla' => 'He leído el texto.',
            ];
        }

        if ($conAnexo) {
            return [
                'declaracion' => 'Declaro haber revisado la información de la actividad, sus condiciones y el documento adjunto.',
                'casilla' => 'He leído las condiciones y abrí el documento.',
                'si' => 'Autorizar participación',
                'no' => 'No autorizo la participación',
                'titulo_texto' => 'Condiciones de la actividad',
                'titulo_bloque' => 'Autorización del apoderado',
                'si_no' => 'Si no autorizas',
                'badge_si' => 'Autorizado',
                'badge_no' => 'No autorizado',
                'elige' => 'Elige si autorizas o no.',
                'confirmacion' => '',
                'boton_confirmar' => 'Confirmar respuesta',
                'guardado' => 'Tu respuesta quedó registrada.',
            ];
        }

        return [
            'declaracion' => self::DECLARACION,
            'casilla' => self::CASILLA,
            'si' => 'Autorizar participación',
            'no' => 'No autorizo la participación',
            'titulo_texto' => 'Condiciones de la actividad',
            'titulo_bloque' => 'Autorización del apoderado',
            'si_no' => 'Si no autorizas',
            'badge_si' => 'Autorizado',
            'badge_no' => 'No autorizado',
            'elige' => 'Elige si autorizas o no.',
            'confirmacion' => '',
            'boton_confirmar' => 'Confirmar respuesta',
            'guardado' => 'Tu respuesta quedó registrada.',
        ];
    }

    public static function nombreAnexoDescarga(?string $nombre): string
    {
        $base = basename(str_replace('\\', '/', (string) $nombre));
        $limpio = trim((string) preg_replace('/[^A-Za-z0-9._ -]/', '', $base));

        if ($limpio === '' || ! str_ends_with(strtolower($limpio), '.pdf')) {
            return 'documento.pdf';
        }

        return $limpio;
    }
}
