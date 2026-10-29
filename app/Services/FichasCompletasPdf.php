<?php

namespace App\Services;

use App\Models\ContactoEmergencia;
use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\NutricionFicha;
use App\Models\SaludFicha;
use Barryvdh\DomPDF\Facade\Pdf;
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

    public static function logoSrc(): ?string
    {
        return self::logoIncrustado();
    }

    /**
     * Una fila del informe clínico: identidad y los datos que la doctora
     * revisa en la lista, sin las preguntas largas de la ficha individual.
     *
     * @return array{
     *     id: int,
     *     nombre: string,
     *     documentoEtiqueta: string,
     *     documento: string,
     *     medica: array{registrada: bool, sangre?: string, alergia?: string, enfermedad?: string, medicamento?: string, notas?: string},
     *     nutricion: array{registrada: bool, dieta?: string, alergia?: string, indicacion?: string, evitar?: string}
     * }
     */
    public static function clinica(Hijo $hijo): array
    {
        $hijo->loadMissing(['saludFicha', 'nutricionFicha']);

        return [
            'id' => $hijo->id,
            'nombre' => self::texto($hijo->nombres),
            'documentoEtiqueta' => self::etiquetaDocumento($hijo->doc_tipo),
            'documento' => self::texto($hijo->doc_numero),
            'medica' => self::medicaCompacta($hijo->saludFicha),
            'nutricion' => self::nutricionCompacta($hijo->nutricionFicha),
        ];
    }

    /**
     * @return array{
     *     alumno: string,
     *     generadoEn: string,
     *     logoSrc: ?string,
     *     resumen: array{nombre: string, colegio: string, seccion_grado: string},
     *     personales: array{estudiante: array<int, array{etiqueta: string, valor: string, badge: ?string}>, responsable: array<int, array{etiqueta: string, valor: string, badge: ?string}>, emergencias: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>}>},
     *     medica: array{izquierda: array<int, array{etiqueta: string, valor: string, badge: ?string}>, derecha: array<int, array{etiqueta: string, valor: string, badge: ?string}>},
     *     nutricion: array{alergias: array<int, array{etiqueta: string, valor: string, badge: ?string}>, habitos: array<int, array{etiqueta: string, valor: string, badge: ?string}>},
     *     equipaje: array{maletas: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>, imagenes: array<int, array{etiqueta: string, src: string}>}>}
     * }
     */
    public static function datos(Hijo $hijo): array
    {
        // Volvemos a cargar las relaciones para que el archivo refleje la última
        // información guardada, incluso si el modelo llegó con datos precargados.
        $hijo->load([
            'user',
            'contactosEmergencia',
            'saludFicha',
            'nutricionFicha',
            'inscripciones.grupo',
            'equipajes',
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
            'equipaje' => self::equipaje($hijo),
        ];
    }

    /**
     * @return array{estudiante: array<int, array{etiqueta: string, valor: string, badge: ?string}>, responsable: array<int, array{etiqueta: string, valor: string, badge: ?string}>, emergencias: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>}>}
     */
    private static function personales(Hijo $hijo): array
    {
        $parentesco = $hijo->user?->parentesco;

        $contactos = $hijo->contactosEmergencia;
        $emergencias = [];
        if ($contactos->isEmpty()) {
            $emergencias[] = [
                'titulo' => 'Contacto adicional',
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
                        ? 'Contacto adicional '.($indice + 1)
                        : 'Contacto adicional',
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
                self::fila('Nombre completo', $hijo->nombres),
                self::fila('Documento de identidad', $hijo->doc_numero),
                self::fila('Fecha de nacimiento', $hijo->fecha_nacimiento?->format('d/m/Y')),
                self::fila('Género', self::genero($hijo->genero)),
                self::fila('País de origen', $hijo->pais_origen),
                self::fila('Teléfono del estudiante', $hijo->celular),
            ],
            'responsable' => [
                self::fila('Nombre completo', $hijo->user?->name),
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
     * Columnas cortas de salud para la tabla del informe.
     * Usa los mismos campos que la ficha individual, con el valor ya resumido.
     *
     * @return array{registrada: bool, sangre?: string, alergia?: string, enfermedad?: string, medicamento?: string, notas?: string}
     */
    private static function medicaCompacta(?SaludFicha $salud): array
    {
        if (! $salud) {
            return ['registrada' => false];
        }

        $tratamiento = $salud->tratamientos_actuales[0] ?? [];
        $enfermedad = $salud->enfermedades_preexistentes[0] ?? [];
        $alergia = $salud->alergias_medicas[0] ?? [];

        $detalleAlergia = self::limpio($alergia['alergia'] ?? null);
        $cuidados = self::limpio($alergia['observaciones'] ?? null);
        $condicion = self::limpio($tratamiento['condicion_medica'] ?? null)
            ?: self::limpio($enfermedad['enfermedad'] ?? null);
        $medicamento = self::limpio($tratamiento['medicamento'] ?? null);
        $frecuencia = self::limpio($tratamiento['frecuencia'] ?? null);

        $alergiaTexto = 'No';
        if ($detalleAlergia !== null) {
            $alergiaTexto = $detalleAlergia;
            if ($cuidados !== null) {
                $alergiaTexto .= "\nCuidados: ".$cuidados;
            }
        }

        $medicamentoTexto = 'No';
        if ($medicamento !== null) {
            $medicamentoTexto = $frecuencia !== null
                ? $medicamento."\n".$frecuencia
                : $medicamento;
        }

        $notas = [];
        $vacunas = self::vacunas($salud->vacunas_recibidas ?? []);
        if ($vacunas !== 'No indicadas') {
            $notas[] = 'Vacunas: '.$vacunas;
        }
        $seguros = collect($salud->seguros_medicos ?? []);
        $particular = $seguros->first(fn ($seguro) => ($seguro['tipo'] ?? null) === 'particular');
        if ($particular !== null) {
            $seguro = self::limpio($particular['nombre'] ?? null) ?? 'Sí';
            $poliza = self::limpio($particular['numero_poliza'] ?? null);
            $notas[] = 'Seguro: '.($poliza !== null ? $seguro.' · '.$poliza : $seguro);
        }
        $adicional = self::limpio($salud->informacion_adicional);
        if ($adicional !== null) {
            $notas[] = $adicional;
        }

        return [
            'registrada' => true,
            'sangre' => self::sangreCorta($salud->grupo_sanguineo, $salud->factor_rh),
            'alergia' => $alergiaTexto,
            'enfermedad' => $condicion ?? 'No',
            'medicamento' => $medicamentoTexto,
            'notas' => $notas === [] ? '—' : implode("\n", $notas),
        ];
    }

    /**
     * Columnas cortas de nutrición para la misma tabla.
     *
     * @return array{registrada: bool, dieta?: string, alergia?: string, indicacion?: string, evitar?: string}
     */
    private static function nutricionCompacta(?NutricionFicha $nutricion): array
    {
        if (! $nutricion) {
            return ['registrada' => false];
        }

        $alimento = self::limpio($nutricion->alimento_alergia);
        $indicacion = 'No';
        if ($nutricion->alimentacion_medica === 'Sí') {
            $indicacion = self::limpio($nutricion->indicaciones_alimentarias) ?? 'Sí';
        } elseif ($nutricion->alimentacion_medica !== 'No') {
            $indicacion = '—';
        }

        $evitar = self::valorOpcional($nutricion->alimento_evitar) ?? 'No';
        $asistencia = self::valorOpcional($nutricion->detalle_preferencia_alimentaria);
        if ($asistencia !== null && $asistencia !== 'No') {
            $evitar = ($evitar === 'No' ? '' : $evitar."\n").'Asistencia: '.$asistencia;
        }

        return [
            'registrada' => true,
            'dieta' => self::limpio($nutricion->especificar_dieta) ?? '—',
            'alergia' => $alimento ?? 'No',
            'indicacion' => $indicacion,
            'evitar' => $evitar,
        ];
    }

    private static function sangreCorta(?string $grupo, ?string $factor): string
    {
        $grupo = self::limpio($grupo);
        $signo = match ($factor) {
            '+' => '+',
            '-' => '−',
            default => null,
        };

        if ($grupo && $signo) {
            return $grupo.$signo;
        }

        return $grupo ?? $signo ?? '—';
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
        $cuidados = self::limpio($alergia['observaciones'] ?? null);

        $seguros = collect($salud->seguros_medicos ?? []);
        // El tipo "agencia" lo escribe el sistema (Medix Travel). No es un dato de la ficha.
        $particular = $seguros->first(fn ($seguro) => ($seguro['tipo'] ?? null) === 'particular');

        $izquierda = [
            self::fila('Grupo sanguíneo', $salud->grupo_sanguineo),
            self::fila('¿Es positivo o negativo?', self::factorRh($salud->factor_rh)),
            self::filaSiNo('¿Su hijo(a) tiene alguna alergia conocida?', $detalleAlergia !== null),
        ];
        if ($detalleAlergia !== null) {
            $izquierda[] = self::fila('¿Qué alergias tiene?', $detalleAlergia);
            $izquierda[] = self::fila('¿Qué cuidados debemos tener en caso de una reacción?', $cuidados);
        }
        $izquierda[] = self::filaSiNo(
            '¿Su hijo(a) tiene alguna enfermedad preexistente que requiera atención?',
            $condicion !== null
        );
        if ($condicion !== null) {
            $izquierda[] = self::fila('¿Qué enfermedad preexistente tiene?', $condicion);
        }

        $derecha = [
            self::filaSiNo(
                '¿Toma medicamentos regularmente o necesita llevar alguno para emergencias?',
                $medicamento !== null
            ),
        ];
        if ($medicamento !== null) {
            $derecha[] = self::fila('Nombre del medicamento', $medicamento);
            $derecha[] = self::fila('¿Cada cuánto?', $frecuencia);
        }
        $derecha[] = self::filaSiNo(
            'Además del seguro de viaje proporcionado por la agencia, ¿su hijo(a) tiene un seguro de salud particular?',
            $particular !== null
        );
        if ($particular !== null) {
            $derecha[] = self::fila('Nombre del seguro', $particular['nombre'] ?? null);
            $derecha[] = self::fila('Número de póliza', $particular['numero_poliza'] ?? null);
            $derecha[] = self::fila('Teléfono de aseguradora', $particular['telefono_contacto'] ?? null);
        }
        $derecha[] = self::fila('Vacunas seleccionadas', self::vacunas($salud->vacunas_recibidas ?? []));
        $derecha[] = self::fila(
            '¿Hay alguna otra indicación médica o limitación física que debamos conocer?',
            $salud->informacion_adicional
        );

        return [
            'izquierda' => $izquierda,
            'derecha' => $derecha,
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
            self::fila('¿Qué tipo de alimentación sigue su hijo(a)?', self::dieta($nutricion->especificar_dieta)),
            self::filaSiNo('¿Su hijo(a) tiene alguna alergia o intolerancia alimentaria?', $tieneIntolerancia),
        ];
        if ($tieneIntolerancia) {
            $alergias[] = self::fila('¿Qué alimento le causa alergia o intolerancia?', $alimento);
        }
        $alergias[] = self::filaRespuestaSiNo(
            '¿Necesita una alimentación especial por indicación médica?',
            $nutricion->alimentacion_medica
        );
        if ($nutricion->alimentacion_medica === 'Sí') {
            $alergias[] = self::fila(
                '¿Qué indicaciones alimentarias debemos tener en cuenta?',
                $nutricion->indicaciones_alimentarias
            );
        }

        $habitos = [
            self::fila(
                '¿Hay algún otro alimento que su hijo(a) prefiera evitar?',
                self::valorOpcional($nutricion->alimento_evitar)
            ),
            self::fila(
                '¿Necesita asistencia para alimentarse?',
                self::valorOpcional($nutricion->detalle_preferencia_alimentaria)
            ),
        ];

        return [
            'alergias' => $alergias,
            'habitos' => $habitos,
        ];
    }

    /**
     * @return array{maletas: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string, badge: ?string}>, imagenes: array<int, array{etiqueta: string, src: string}>}>}
     */
    private static function equipaje(Hijo $hijo): array
    {
        $imageStorage = app(ImageStorageService::class);

        $maletas = $hijo->equipajes
            ->sortBy('id')
            ->values()
            ->map(function ($maleta) use ($imageStorage) {
                $imagenes = collect([
                    ['etiqueta' => 'Foto de la maleta', 'ruta' => $maleta->images],
                    ['etiqueta' => 'Comprobante de compra', 'ruta' => $maleta->comprobante],
                ])->map(function (array $imagen) use ($imageStorage) {
                    $src = $imageStorage->toPdfDataUri($imagen['ruta']);

                    return $src ? [
                        'etiqueta' => $imagen['etiqueta'],
                        'src' => $src,
                    ] : null;
                })->filter()->values()->all();

                return [
                    'titulo' => self::tipoMaleta($maleta->tip_maleta),
                    'filas' => [
                        self::fila('Descripción de la maleta', $maleta->caracteristicas),
                        self::fila('Estado actual de la maleta', self::estadoMaleta($maleta->estado_maleta)),
                        self::fila('¿Tiene boleta, factura o recibo de compra de su maleta?', $maleta->tiene_comprobante ? 'Sí' : 'No'),
                    ],
                    'imagenes' => $imagenes,
                ];
            })->all();

        return ['maletas' => $maletas];
    }

    /**
     * El PNG original mide unos 6500px. Abrirlo en el servidor (GD + poca RAM)
     * tumba la generación y WhatsApp manda solo el texto. El JPG ya viene chico.
     */
    private static function logoIncrustado(): ?string
    {
        $ruta = public_path('imgs/logo_pdf.jpg');
        if (! is_file($ruta)) {
            return null;
        }

        $jpeg = @file_get_contents($ruta);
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
            if (in_array($clave, ['covid_dosis', 'covid_efectos', 'estado_esquema'], true)) {
                continue;
            }
            if ($valor === true) {
                $nombres[] = (string) $clave;
            }
        }

        if ($nombres === []) {
            return 'No indicadas';
        }

        return implode(', ', $nombres);
    }

    private static function factorRh(?string $factor): ?string
    {
        return match ($factor) {
            '+' => 'positivo (+)',
            '-' => 'negativo (−)',
            default => self::limpio($factor),
        };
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
            'Omnívora' => 'Variada (incluye carnes y vegetales)',
            default => $dieta,
        };
    }

    private static function tipoMaleta(mixed $tipo): string
    {
        return match ((int) $tipo) {
            Equipaje::TIPO_CABINA => 'Maleta de cabina (8 kg)',
            Equipaje::TIPO_BODEGA => 'Maleta de bodega (23 kg)',
            default => 'Maleta registrada',
        };
    }

    private static function estadoMaleta(?string $estado): ?string
    {
        return match (self::limpio($estado)) {
            'sin_danos' => 'Sin daños',
            'con_danos' => 'Con daños o desgaste',
            default => self::limpio($estado),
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

    private static function etiquetaDocumento(?string $tipo): string
    {
        return match ($tipo) {
            'carnet_extranjeria' => 'Carné de extranjería',
            'pasaporte' => 'Pasaporte',
            default => 'DNI',
        };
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

    /**
     * @return array{etiqueta: string, valor: string, badge: ?string}
     */
    private static function filaRespuestaSiNo(string $etiqueta, ?string $respuesta): array
    {
        if (! in_array($respuesta, ['Sí', 'No'], true)) {
            return self::fila($etiqueta, null);
        }

        return self::fila($etiqueta, $respuesta, $respuesta === 'Sí' ? 'si' : 'no');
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
