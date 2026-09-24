<?php

namespace App\Services;

use App\Models\Hijo;
use App\Models\NutricionFicha;
use App\Models\SaludFicha;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Str;

/**
 * Arma el PDF que acompaña el WhatsApp al completar las 3 fichas.
 * Se genera en memoria: el archivo tiene datos médicos y no se publica.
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
     * @return array{alumno: string, generadoEn: string, secciones: array<int, array{titulo: string, filas: array<int, array{etiqueta: string, valor: string}>}>}
     */
    public static function datos(Hijo $hijo): array
    {
        $hijo->loadMissing(['user', 'contactosEmergencia', 'saludFicha', 'nutricionFicha']);

        return [
            'alumno' => $hijo->nombres ?: 'Estudiante',
            'generadoEn' => now('America/Lima')->format('d/m/Y H:i'),
            'secciones' => [
                self::seccionPersonales($hijo),
                self::seccionSalud($hijo->saludFicha),
                self::seccionNutricion($hijo->nutricionFicha),
            ],
        ];
    }

    /**
     * @return array{titulo: string, filas: array<int, array{etiqueta: string, valor: string}>}
     */
    private static function seccionPersonales(Hijo $hijo): array
    {
        $documento = trim(implode(' ', array_filter([
            $hijo->doc_tipo,
            $hijo->doc_numero,
        ])));

        $filas = [
            self::fila('Nombres', $hijo->nombres),
            self::fila('Documento', $documento),
            self::fila('Fecha de nacimiento', $hijo->fecha_nacimiento?->format('d/m/Y')),
            self::fila('Género', self::genero($hijo->genero)),
            self::fila('País de origen', $hijo->pais_origen),
            self::fila('Celular del estudiante', $hijo->celular),
            self::fila('Apoderado', $hijo->user?->name),
            self::fila('Teléfono del apoderado', $hijo->user?->phone),
        ];

        $contactos = $hijo->contactosEmergencia;
        if ($contactos->isEmpty()) {
            $filas[] = self::fila('Familiar de aviso', null);
        } else {
            foreach ($contactos->values() as $indice => $contacto) {
                $prefijo = $contactos->count() > 1 ? 'Familiar '.($indice + 1).' — ' : '';
                $filas[] = self::fila($prefijo.'Familiar de aviso', $contacto->nombre);
                $filas[] = self::fila($prefijo.'Parentesco', $contacto->parentesco);
                $filas[] = self::fila($prefijo.'Teléfono', $contacto->telefono);
                $filas[] = self::fila(
                    $prefijo.'Recibe avisos del viaje',
                    $contacto->recibe_notificaciones ? 'Sí' : 'No'
                );
            }
        }

        $filas[] = self::fila('Indicación para una emergencia', $hijo->informacion_adicional);

        return [
            'titulo' => 'Datos personales',
            'filas' => $filas,
        ];
    }

    /**
     * @return array{titulo: string, filas: array<int, array{etiqueta: string, valor: string}>}
     */
    private static function seccionSalud(?SaludFicha $salud): array
    {
        if (! $salud) {
            return [
                'titulo' => 'Ficha médica',
                'filas' => [self::fila('Estado', 'Sin registro')],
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
        $particular = $seguros->first(fn ($seguro) => ($seguro['tipo'] ?? null) === 'particular');
        $agencia = $seguros->first(fn ($seguro) => ($seguro['tipo'] ?? null) === 'agencia');

        $filas = [
            self::fila('Tipo de sangre', self::tipoSangre($salud->grupo_sanguineo, $salud->factor_rh)),
            self::fila('¿Tiene enfermedad o condición?', $condicion ? 'Sí' : 'No'),
            self::fila('Enfermedad o condición', $condicion ?: 'No'),
            self::fila('¿Toma algún medicamento ahora?', $medicamento ? 'Sí' : 'No'),
            self::fila('Medicamento', $medicamento ?: 'No'),
            self::fila('Cada cuánto', $frecuencia ?: ($medicamento ? null : 'No')),
            self::fila('¿Tiene alguna alergia?', $detalleAlergia ? 'Sí' : 'No'),
            self::fila('Alergia', $detalleAlergia ?: 'No'),
            self::fila('Cuidados si hay reacción', $cuidados ?: ($detalleAlergia ? null : 'No')),
            self::fila('¿Tiene otro seguro de salud?', $particular ? 'Sí' : 'No'),
            self::fila('Nombre del seguro', $particular['nombre'] ?? 'No'),
            self::fila('Número de póliza', $particular['numero_poliza'] ?? ($particular ? null : 'No')),
            self::fila('Teléfono del seguro', $particular['telefono_contacto'] ?? ($particular ? null : 'No')),
            self::fila('Seguro del viaje', self::seguroViaje($agencia)),
            self::fila('Vacunas', self::vacunas($salud->vacunas_recibidas ?? [])),
            self::fila('Nota para el doctor', $salud->informacion_adicional),
            self::fila('Archivo adjunto', self::adjunto($salud->archivos_adjuntos ?? [])),
        ];

        $medicamentoEnfermedad = self::limpio($enfermedad['medicamento'] ?? null);
        if ($medicamentoEnfermedad && $medicamentoEnfermedad !== $medicamento) {
            $filas[] = self::fila('Medicamento de la enfermedad', $medicamentoEnfermedad);
        }

        return [
            'titulo' => 'Ficha médica',
            'filas' => $filas,
        ];
    }

    /**
     * @return array{titulo: string, filas: array<int, array{etiqueta: string, valor: string}>}
     */
    private static function seccionNutricion(?NutricionFicha $nutricion): array
    {
        if (! $nutricion) {
            return [
                'titulo' => 'Ficha nutricional',
                'filas' => [self::fila('Estado', 'Sin registro')],
            ];
        }

        $alimento = $nutricion->alimento_alergia;
        $tieneIntolerancia = self::limpio($alimento) !== null;

        $filas = [
            self::fila('¿Algún alimento le causa alergia o intolerancia?', $tieneIntolerancia ? 'Sí' : 'No'),
            self::fila('Cuál', $tieneIntolerancia ? $alimento : 'No'),
            self::fila('Qué come normalmente', self::dieta($nutricion->especificar_dieta)),
            self::fila('Qué no debe comer', self::valorOpcional($nutricion->alimento_evitar)),
            self::fila('Algo más para las comidas', self::valorOpcional($nutricion->detalle_preferencia_alimentaria)),
        ];

        if (self::limpio($nutricion->reaccion_alergia)) {
            $filas[] = self::fila('Reacción', $nutricion->reaccion_alergia);
        }
        if ($nutricion->peso !== null && $nutricion->peso !== '') {
            $filas[] = self::fila('Peso', $nutricion->peso);
        }
        if ($nutricion->talla !== null && $nutricion->talla !== '') {
            $filas[] = self::fila('Talla', $nutricion->talla);
        }
        if (self::limpio($nutricion->restriccion_cultural)) {
            $filas[] = self::fila('Restricción cultural', $nutricion->restriccion_cultural);
        }
        if (self::limpio($nutricion->necesidades_comidas)) {
            $filas[] = self::fila('Necesidades en las comidas', $nutricion->necesidades_comidas);
        }

        return [
            'titulo' => 'Ficha nutricional',
            'filas' => $filas,
        ];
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

    /**
     * Nombre y póliza en líneas separadas, como en la ficha impresa.
     *
     * @param  array<string, mixed>|null  $agencia
     */
    private static function seguroViaje(?array $agencia): ?string
    {
        if (! $agencia) {
            return null;
        }

        $lineas = array_filter([
            self::limpio($agencia['nombre'] ?? null),
            self::limpio($agencia['numero_poliza'] ?? null),
        ]);

        return $lineas === [] ? null : implode("\n", $lineas);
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
     * @return array{etiqueta: string, valor: string}
     */
    private static function fila(string $etiqueta, mixed $valor): array
    {
        $texto = self::limpio($valor);

        return [
            'etiqueta' => $etiqueta,
            'valor' => $texto ?? 'No indicado',
        ];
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
