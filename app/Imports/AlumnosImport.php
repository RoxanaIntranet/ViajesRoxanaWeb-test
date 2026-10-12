<?php

namespace App\Imports;

use App\Models\User;
use App\Models\Hijo;
use App\Models\PulseraNfc;
use App\Models\Inscripcion;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use Carbon\Carbon;

class AlumnosImport implements ToCollection, WithHeadingRow
{
    public function collection(Collection $rows)
    {
        foreach ($rows as $row) {
            if (empty($row['dni_alumno'])) {
                break;
            }

            // 1. EL PADRE
            $padre = User::firstOrCreate(
                ['dni' => $row['dni_padre']], 
                [
                    'name' => $row['nombre_padre'],
                    'email' => trim($row['correo_padre']),
                    'phone' => $row['telefono_padre'] ?? $row['dni_padre'],
                    'tipo_doc' => 1, 
                    'parentesco' => 3, 
                    'password' => Hash::make(trim($row['dni_padre'])),
                    'is_admin' => 0,
                    'rol' => 2, 
                    'estado' => 1,
                    'privacy_policy_accepted' => 0,
                    'terms_accepted' => 0,
                    'marketing_accepted' => 0,
                ]
            );

            // 2. EL ALUMNO
            $hijo = Hijo::create([
                'user_id' => $padre->id, 
                'doc_tipo' => 1, 
                'doc_numero' => $row['dni_alumno'],
                'nombres' => $row['nombre_alumno'],
                'password_hijo' => Hash::make($row['dni_alumno']),
                'grado' => $row['grupo'],
                'seccion' => $row['subgrupo'],
                'ver_fichas' => 0,
                'fecha_nacimiento' => !empty($row['fecha_nacimiento']) ? (is_numeric($row['fecha_nacimiento']) ? Carbon::instance(Date::excelToDateTimeObject($row['fecha_nacimiento']))->format('Y-m-d') : Carbon::parse($row['fecha_nacimiento'])->format('Y-m-d')) : null,
            ]);

            // 3. LA INSCRIPCIÓN
            Inscripcion::create([
                'hijo_id' => $hijo->id,
                'paquete_id' => $row['paquete'],
                'grupo_id' => $row['grupo'],
                'subgrupo_id' => $row['subgrupo'],
                'usuario_id' => $padre->id,
                'confirmado' => 1
            ]);

            // 4. LA PULSERA
            if (!empty($row['codigo_impreso'])) {
                PulseraNfc::create([
                    'hijo_id' => $hijo->id,
                    'tipo' => 1, 
                    'nombre' => $row['codigo_impreso'], 
                    'token' => $row['token'],           
                    'estado' => $row['estado'] ?? 1
                ]);
            }
        }
    }
}