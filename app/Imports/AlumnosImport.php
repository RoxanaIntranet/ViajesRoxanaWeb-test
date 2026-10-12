<?php

namespace App\Imports;

use App\Models\Participante;
use App\Models\Grupo;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

class AlumnosImport implements ToCollection, WithHeadingRow
{
    protected $grupo_id;
    protected $paquete_id;

    public function __construct($grupo_id)
    {
        $this->grupo_id = $grupo_id;
        $grupo = Grupo::findOrFail($grupo_id);
        $this->paquete_id = $grupo->paquete_id;
    }

    public function collection(Collection $rows)
    {
        $errores = [];

        foreach ($rows as $index => $row) {
            $numeroFila = $index + 2; // +2 por el encabezado de Excel

            $dni = trim($row['doc_numero'] ?? '');
            $nombres = trim($row['nombres'] ?? '');

            // Si toda la fila está vacía, la ignoramos silenciosamente
            if (empty($dni) && empty($nombres)) {
                continue;
            }

            // Si falta uno de los dos datos obligatorios, registramos el error
            if (empty($dni) || empty($nombres)) {
                $errores[] = "Fila {$numeroFila}: Falta el DNI o los nombres del alumno.";
                continue;
            }

            $fechaNacimiento = null;
            if (!empty($row['fecha_nacimiento'])) {
                try {
                    $fechaNacimiento = is_numeric($row['fecha_nacimiento']) 
                        ? Carbon::instance(Date::excelToDateTimeObject($row['fecha_nacimiento']))->format('Y-m-d') 
                        : Carbon::parse($row['fecha_nacimiento'])->format('Y-m-d');
                } catch (\Exception $e) {
                    $fechaNacimiento = null;
                }
            }

            Participante::updateOrCreate(
                [
                    'grupo_id' => $this->grupo_id,
                    'doc_numero' => $dni
                ],
                [
                    'paquete_id' => $this->paquete_id,
                    'nombres' => $nombres,
                    'doc_tipo' => $row['doc_tipo'] ?? 'DNI',
                    'fecha_nacimiento' => $fechaNacimiento,
                    'grado' => $row['grado'] ?? null,
                    'seccion' => $row['seccion'] ?? null,
                    'genero' => strtolower(trim($row['genero'] ?? '')),
                    'pasaporte' => $row['pasaporte'] ?? null,
                    'estado' => 'pendiente',
                ]
            );
        }

        // Si hubo filas con errores, detenemos el proceso y enviamos el reporte
        if (!empty($errores)) {
            throw ValidationException::withMessages([
                'archivo' => 'Se encontraron errores en el Excel: ' . implode(' | ', $errores)
            ]);
        }
    }
}