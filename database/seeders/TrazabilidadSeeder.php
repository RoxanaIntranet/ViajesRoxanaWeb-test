<?php

namespace Database\Seeders;

use App\Models\Inscripcion;
use App\Models\Trazabilidad;
use Illuminate\Database\Seeder;

class TrazabilidadSeeder extends Seeder
{
    public function run(): void
    {
        $inscripciones = Inscripcion::with(['grupo.paquete', 'hijo', 'subgrupo'])->get();

        $actividades = [
            'Llegada al punto de encuentro',
            'Abordaje del transporte',
            'Llegada al destino',
            'Check-in en el hotel',
            'Inicio de actividad turística',
            'Almuerzo en restaurante',
            'Actividad recreativa',
            'Cena grupal',
            'Descanso nocturno',
            'Desayuno',
            'Excursión matutina',
            'Regreso seguro',
        ];

        $coordenadasBase = [
            'Cartagena' => ['lat' => 10.3910, 'lng' => -75.4794],
            'San Andrés' => ['lat' => 12.5847, 'lng' => -81.7006],
            'Bogotá' => ['lat' => 4.7110, 'lng' => -74.0721],
            'Medellín' => ['lat' => 6.2442, 'lng' => -75.5812],
            'Eje Cafetero' => ['lat' => 4.5389, 'lng' => -75.6814],
            'Santa Marta' => ['lat' => 11.2408, 'lng' => -74.2099],
        ];

        foreach ($inscripciones as $inscripcion) {
            if (!$inscripcion->grupo || $inscripcion->grupo->fecha_inicio > now()) {
                continue;
            }

            $destino = $inscripcion->grupo->paquete->destino ?? '';
            $coordenadaBase = $coordenadasBase['Bogotá'];

            foreach ($coordenadasBase as $lugar => $coord) {
                if (str_contains($destino, $lugar)) {
                    $coordenadaBase = $coord;
                    break;
                }
            }

            $numRegistros = rand(2, 5);

            for ($i = 0; $i < $numRegistros; $i++) {
                Trazabilidad::create([
                    'paquete_id' => $inscripcion->paquete_id,
                    'grupo_id' => $inscripcion->grupo_id,
                    'subgrupo_id' => $inscripcion->subgrupo_id,
                    'hijo_id' => $inscripcion->hijo_id,
                    'descripcion' => $actividades[array_rand($actividades)],
                    'latitud' => $coordenadaBase['lat'] + (rand(-200, 200) / 10000),
                    'longitud' => $coordenadaBase['lng'] + (rand(-200, 200) / 10000),
                ]);
            }
        }
    }
}
