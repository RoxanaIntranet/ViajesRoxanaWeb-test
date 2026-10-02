<?php

namespace App\Services;

use App\Models\ContactoEmergencia;
use App\Models\Hijo;
use App\Models\NutricionFicha;
use App\Models\SaludFicha;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonInterface;
use Illuminate\Support\Str;

/**
 * Arma el PDF que acompaña el WhatsApp al completar las 3 fichas.
 * Se genera en memoria: el archivo tiene datos médicos y no se publica.
 *
 * El colegio del resumen es el nombre del grupo de la inscripción más reciente.
 * En el perfil ese mismo nombre se muestra como colegio.
 */
class FichasCompletasPdf
{
    public static function bytes(Hijo $hijo): string
    {
        return Pdf::loadView('fichas.completas-pdf', self::datos($hijo))
            ->setPaper('a4')
            ->output();
    }

    public static function filename(Hijo $hijo): string
    {
        $slug = Str::slug($hijo->nombres ?: 'estudiante');

        return 'fichas-'.($slug !== '' ? $slug : 'estudiante').'.pdf';
    }

    /**
     * @return array{
     *     alumno: string,
     *     generadoEn: string,
     *     logoSrc: ?string,
     *     resumen: array{nombre: string, colegio: string, seccion_grado: string},
     *     personales: array{estudiante: array<int, array{etiqueta: string, valor: string, badge: ?string}>, responsable: array<int, array{etiqueta: string, valor: string, badge: ?string}>, emergencias: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>}>},
     *     medica: array{izquierda: array<int, array{etiqueta: string, valor: string, badge: ?string}>, derecha: array<int, array{etiqueta: string, valor: string, badge: ?string}>},
     *     nutricion: array{alergias: array<int, array{etiqueta: string, valor: string, badge: ?string}>, habitos: array<int, array{etiqueta: string, valor: string, badge: ?string}>}
     * }
     */
    public static function datos(Hijo $hijo): array
    {
        $hijo->loadMissing([
            'user',
            'contactosEmergencia',
            'saludFicha',
            'nutricionFicha',
            'inscripciones.grupo',
        ]);

        $colegio = $hijo->inscripciones
            ->sortByDesc('id')
            ->first()
            ?->grupo
            ?->nombre;

        return [
            'alumno' => $hijo->nombres ?: 'Estudiante',
            'generadoEn' => now('America/Lima')->format('d/m/Y H:i'),
            'logoSrc' => self::logoIncrustado(),
            'resumen' => [
                'nombre' => self::texto($hijo->nombres),
                'colegio' => self::texto($colegio),
                'seccion_grado' => self::seccionGrado($hijo->seccion, $hijo->grado),
            ],
            'personales' => self::personales($hijo),
            'medica' => self::medica($hijo->saludFicha),
            'nutricion' => self::nutricion($hijo->nutricionFicha),
        ];
    }

    /**
     * @return array{estudiante: array<int, array{etiqueta: string, valor: string, badge: ?string}>, responsable: array<int, array{etiqueta: string, valor: string, badge: ?string}>, emergencias: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>}>}
     */
    private static function personales(Hijo $hijo): array
    {
        $documento = trim(implode(' ', array_filter([
            $hijo->doc_tipo,
            $hijo->doc_numero,
        ])));
        $parentesco = $hijo->user?->parentesco;

        $contactos = $hijo->contactosEmergencia;
        $emergencias = [];
        if ($contactos->isEmpty()) {
            $emergencias[] = [
                'titulo' => 'Contacto de emergencia',
                'filas' => [
                    self::fila('Nombre', null),
                    self::fila('Parentesco', null),
                    self::fila('Teléfono', null),
                    self::fila('Recibe notificaciones', self::destinatariosAviso($hijo, null)),
                ],
            ];
        } else {
            $varios = $contactos->count() > 1;
            foreach ($contactos->values() as $indice => $contacto) {
                $emergencias[] = [
                    'titulo' => $varios
                        ? 'Contacto de emergencia '.($indice + 1)
                        : 'Contacto de emergencia',
                    'filas' => [
                        self::fila('Nombre', $contacto->nombre),
                        self::fila('Parentesco', $contacto->parentesco),
                        self::fila('Teléfono', $contacto->telefono),
                        self::fila('Recibe notificaciones', self::destinatariosAviso($hijo, $contacto)),
                    ],
                ];
            }
        }

        return [
            'estudiante' => [
                self::fila('Nombres', $hijo->nombres),
                self::fila('Documento', $documento),
                self::fila('Fecha de nacimiento', $hijo->fecha_nacimiento?->format('d/m/Y')),
                self::fila('Edad', self::edad($hijo->fecha_nacimiento)),
                self::fila('Género', self::genero($hijo->genero)),
                self::fila('País de origen', $hijo->pais_origen),
                self::fila('Celular del estudiante', $hijo->celular),
                self::fila('Información adicional', $hijo->informacion_adicional),
            ],
            'responsable' => [
                self::fila('Nombre', $hijo->user?->name),
                self::fila(
                    'Parentesco',
                    $parentesco === null ? null : ContactoEmergencia::parentescoDesdeUsuario((int) $parentesco)
                ),
                self::fila('Teléfono', $hijo->user?->phone),
            ],
            'emergencias' => $emergencias,
        ];
    }

    /**
     * @return array{izquierda: array<int, array{etiqueta: string, valor: string, badge: ?string}>, derecha: array<int, array{etiqueta: string, valor: string, badge: ?string}>}
     */
    private static function medica(?SaludFicha $salud): array
    {
        if (! $salud) {
            return [
                'izquierda' => [self::fila('Estado', 'Sin registro')],
                'derecha' => [],
            ];
        }

        $tratamiento = $salud->tratamientos_actuales[0] ?? [];
        $enfermedad = $salud->enfermedades_preexistentes[0] ?? [];
        $alergia = $salud->alergias_medicas[0] ?? [];

        $condicion = self::limpio($tratamiento['condicion_medica'] ?? null)
            ?: self::limpio($enfermedad['enfermedad'] ?? null);
        $medicamento = self::limpio($tratamiento['medicamento'] ?? null);
        $frecuencia = self::limpio($tratamiento['frecuencia'] ?? null);

        $detalleAlergia = self::limpio($alergia['alergia'] ?? null);
        $cuidados = self::limpio($alergia['observaciones'] ?? null)
            ?: self::limpio($alergia['medicamento_control'] ?? null);

        $seguros = collect($salud->seguros_medicos ?? []);
        // El tipo "agencia" lo escribe el sistema (Medix Travel). No es un dato de la ficha.
        $particular = $seguros->first(fn ($seguro) => ($seguro['tipo'] ?? null) === 'particular');

        $izquierda = [
            self::fila('Tipo de sangre', self::tipoSangre($salud->grupo_sanguineo, $salud->factor_rh)),
            self::filaSiNo('¿Tiene enfermedad o condición?', $condicion !== null),
            self::fila('Enfermedad o condición', $condicion ?: 'No'),
            self::filaSiNo('¿Toma algún medicamento ahora?', $medicamento !== null),
            self::fila('Medicamentos', $medicamento ?: 'No'),
            self::fila('Frecuencia', $frecuencia ?: ($medicamento ? null : 'No')),
            self::filaSiNo('¿Tiene alguna alergia?', $detalleAlergia !== null),
            self::fila('Alergias', $detalleAlergia ?: 'No'),
            self::fila('Cuidados si hay reacción', $cuidados ?: ($detalleAlergia ? null : 'No')),
        ];

        $medicamentoEnfermedad = self::limpio($enfermedad['medicamento'] ?? null);
        if ($medicamentoEnfermedad && $medicamentoEnfermedad !== $medicamento) {
            $izquierda[] = self::fila('Medicamento de la enfermedad', $medicamentoEnfermedad);
        }

        return [
            'izquierda' => $izquierda,
            'derecha' => [
                self::filaSiNo('¿Tiene seguro de salud?', $particular !== null),
                self::fila('Seguro de salud', $particular['nombre'] ?? 'No'),
                self::fila('Número de póliza', $particular['numero_poliza'] ?? ($particular ? null : 'No')),
                self::fila('Teléfono', $particular['telefono_contacto'] ?? ($particular ? null : 'No')),
                self::fila('Vacunas', self::vacunas($salud->vacunas_recibidas ?? [])),
                self::fila('Nota para el doctor', $salud->informacion_adicional),
                self::fila('Archivo adjunto', self::adjunto($salud->archivos_adjuntos ?? [])),
            ],
        ];
    }

    /**
     * @return array{alergias: array<int, array{etiqueta: string, valor: string, badge: ?string}>, habitos: array<int, array{etiqueta: string, valor: string, badge: ?string}>}
     */
    private static function nutricion(?NutricionFicha $nutricion): array
    {
        if (! $nutricion) {
            return [
                'alergias' => [self::fila('Estado', 'Sin registro')],
                'habitos' => [],
            ];
        }

        $alimento = $nutricion->alimento_alergia;
        $tieneIntolerancia = self::limpio($alimento) !== null;

        $alergias = [
            self::filaSiNo('¿Algún alimento le causa alergia o intolerancia?', $tieneIntolerancia),
            self::fila('Alimento o ingrediente', $tieneIntolerancia ? $alimento : 'No'),
        ];
        if (self::limpio($nutricion->reaccion_alergia)) {
            $alergias[] = self::fila('Reacción', $nutricion->reaccion_alergia);
        }

        $habitos = [
            self::fila('Qué come normalmente', self::dieta($nutricion->especificar_dieta)),
            self::fila('Qué no debe comer', self::valorOpcional($nutricion->alimento_evitar)),
            self::fila('Indicaciones adicionales', self::valorOpcional($nutricion->detalle_preferencia_alimentaria)),
        ];
        if ($nutricion->peso !== null && $nutricion->peso !== '') {
            $habitos[] = self::fila('Peso', $nutricion->peso);
        }
        if ($nutricion->talla !== null && $nutricion->talla !== '') {
            $habitos[] = self::fila('Talla', $nutricion->talla);
        }
        if (self::limpio($nutricion->restriccion_cultural)) {
            $habitos[] = self::fila('Restricción cultural', $nutricion->restriccion_cultural);
        }
        if (self::limpio($nutricion->necesidades_comidas)) {
            $habitos[] = self::fila('Necesidades en las comidas', $nutricion->necesidades_comidas);
        }

        return [
            'alergias' => $alergias,
            'habitos' => $habitos,
        ];
    }

    /**
     * El PNG original mide unos 6500px. Se aplana sobre blanco y se guarda
     * como JPEG: la hoja es blanca, y así el PDF de WhatsApp no pesa ~1 MB.
     */
    private static function logoIncrustado(): ?string
    {
        $ruta = public_path('imgs/logo_pdf.png');
        if (! is_file($ruta)) {
            return null;
        }

        $origen = @imagecreatefrompng($ruta);
        if ($origen === false) {
            return null;
        }

        $ancho = imagesx($origen);
        $alto = imagesy($origen);
        if ($ancho < 1 || $alto < 1) {
            imagedestroy($origen);

            return null;
        }

        $nuevoAncho = 640;
        $nuevoAlto = (int) max(1, round($alto * ($nuevoAncho / $ancho)));
        $copia = imagecreatetruecolor($nuevoAncho, $nuevoAlto);
        $blanco = imagecolorallocate($copia, 255, 255, 255);
        imagefilledrectangle($copia, 0, 0, $nuevoAncho, $nuevoAlto, $blanco);
        imagealphablending($copia, true);
        imagecopyresampled($copia, $origen, 0, 0, 0, 0, $nuevoAncho, $nuevoAlto, $ancho, $alto);
        imagedestroy($origen);

        ob_start();
        imagejpeg($copia, null, 86);
        $jpeg = ob_get_clean();
        imagedestroy($copia);

        if (! is_string($jpeg) || $jpeg === '') {
            return null;
        }

        return 'data:image/jpeg;base64,'.base64_encode($jpeg);
    }

    /**
     * @param  array<string, mixed>  $vacunas
     */
    private static function vacunas(array $vacunas): string
    {
        $nombres = [];
        foreach ($vacunas as $clave => $valor) {
            if (in_array($clave, ['covid_dosis', 'covid_efectos'], true)) {
                continue;
            }
            if ($valor === true) {
                $nombres[] = (string) $clave;
            }
        }

        $detalle = [];
        if (self::limpio($vacunas['covid_dosis'] ?? null)) {
            $detalle[] = 'Dosis COVID: '.$vacunas['covid_dosis'];
        }
        if (self::limpio($vacunas['covid_efectos'] ?? null)) {
            $detalle[] = 'Efectos COVID: '.$vacunas['covid_efectos'];
        }

        if ($nombres === [] && $detalle === []) {
            return 'No indicadas';
        }

        return implode(', ', array_filter([
            $nombres !== [] ? implode(', ', $nombres) : null,
            ...$detalle,
        ]));
    }

    /**
     * @param  array<int, mixed>  $archivos
     */
    private static function adjunto(array $archivos): string
    {
        $nombres = collect($archivos)
            ->filter(fn ($archivo) => is_string($archivo) && $archivo !== '')
            ->map(function (string $ruta) {
                $nombre = basename($ruta);
                // El guardado antepone un timestamp: "1710000000_receta.pdf".
                $sinPrefijo = preg_replace('/^\d+_/', '', $nombre);

                return $sinPrefijo !== '' ? $sinPrefijo : $nombre;
            })
            ->values();

        if ($nombres->isEmpty()) {
            return 'No';
        }

        return $nombres->implode(', ').' (el archivo no va dentro de este PDF)';
    }

    private static function tipoSangre(?string $grupo, ?string $factor): ?string
    {
        if (! self::limpio($grupo) && ! self::limpio($factor)) {
            return null;
        }

        $rh = match ($factor) {
            '+' => 'positivo (+)',
            '-' => 'negativo (−)',
            default => self::limpio($factor),
        };

        return trim(implode(' ', array_filter([$grupo, $rh])));
    }

    private static function genero(?string $genero): ?string
    {
        return match ($genero) {
            'masculino' => 'Masculino',
            'femenino' => 'Femenino',
            'otro' => 'Otro',
            default => self::limpio($genero),
        };
    }

    private static function dieta(?string $dieta): ?string
    {
        $dieta = self::limpio($dieta);
        if ($dieta === null) {
            return null;
        }

        return match ($dieta) {
            'Omnívora' => 'Come de todo',
            default => $dieta,
        };
    }

    /**
     * Quién recibe los avisos de WhatsApp, por nombre.
     * El padre siempre está. El contacto de emergencia entra solo si marcó que sí.
     */
    private static function destinatariosAviso(Hijo $hijo, ?ContactoEmergencia $contacto): ?string
    {
        $nombres = [];

        $padre = self::limpio($hijo->user?->name);
        if ($padre !== null) {
            $nombres[] = $padre;
        }

        if ($contacto?->recibe_notificaciones) {
            $extra = self::limpio($contacto->nombre);
            if ($extra !== null && ! in_array($extra, $nombres, true)) {
                $nombres[] = $extra;
            }
        }

        return $nombres === [] ? null : implode("\n", $nombres);
    }

    /**
     * Años cumplidos. "1 año" solo en singular; el resto va en plural.
     */
    private static function edad(?CarbonInterface $fecha): ?string
    {
        if (! $fecha) {
            return null;
        }

        $anios = $fecha->age;

        return $anios === 1 ? '1 año' : $anios.' años';
    }

    private static function seccionGrado(?string $seccion, ?string $grado): string
    {
        $seccion = self::limpio($seccion);
        $grado = self::limpio($grado);

        if ($seccion && $grado) {
            return $seccion.' - '.$grado;
        }

        return $seccion ?? $grado ?? 'No indicado';
    }

    /**
     * "__NO_APLICA__" es el valor que se guarda cuando el padre responde No.
     */
    private static function valorOpcional(mixed $valor): ?string
    {
        if ($valor === '__NO_APLICA__') {
            return 'No';
        }

        return self::limpio($valor);
    }

    /**
     * @return array{etiqueta: string, valor: string, badge: ?string}
     */
    private static function fila(string $etiqueta, mixed $valor, ?string $badge = null): array
    {
        $texto = self::limpio($valor);

        return [
            'etiqueta' => $etiqueta,
            'valor' => $texto ?? 'No indicado',
            'badge' => $badge,
        ];
    }

    /**
     * Las respuestas Sí/No se pintan como pastilla, no como texto suelto.
     *
     * @return array{etiqueta: string, valor: string, badge: ?string}
     */
    private static function filaSiNo(string $etiqueta, bool $si): array
    {
        return self::fila($etiqueta, $si ? 'Sí' : 'No', $si ? 'si' : 'no');
    }

    private static function texto(mixed $valor): string
    {
        return self::limpio($valor) ?? 'No indicado';
    }

    private static function limpio(mixed $valor): ?string
    {
        if ($valor === null) {
            return null;
        }

        $texto = trim((string) $valor);

        if ($texto === '' || $texto === '__NO_APLICA__') {
            return null;
        }

        return $texto;
    }
}
