<?php

namespace App\Http\Controllers;

use App\Models\PulseraNfc;
use Inertia\Inertia;

class FichaPublicaNfcController extends Controller
{
    /**
     * Ficha pública accesible al escanear la pulsera NFC.
     * Solo expone datos básicos del hijo asignado; sin información administrativa.
     */
    public function show(string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (!$pulsera) {
            abort(404);
        }

        if (!$this->puedeMostrarFicha($pulsera)) {
            return Inertia::render('FichaPublicaNfc/Show', [
                'disponible' => false,
                'motivo' => $this->motivoNoDisponible($pulsera),
            ]);
        }

        $hijo = $pulsera->hijo()->first([
            'nombres',
            'fecha_nacimiento',
            'nums_emergencia',
        ]);

        return Inertia::render('FichaPublicaNfc/Show', [
            'disponible' => true,
            'ficha' => [
                'nombre_completo' => $hijo->nombres,
                'fecha_nacimiento' => $hijo->fecha_nacimiento?->format('Y-m-d'),
                'telefonos_emergencia' => $this->telefonosEmergencia($hijo->nums_emergencia),
            ],
        ]);
    }

    private function puedeMostrarFicha(PulseraNfc $pulsera): bool
    {
        return $pulsera->hijo_id !== null
            && (int) $pulsera->estado === PulseraNfc::ESTADO_ASIGNADA;
    }

    private function motivoNoDisponible(PulseraNfc $pulsera): string
    {
        if (!$pulsera->hijo_id) {
            return 'Esta pulsera aún no está asignada a un participante.';
        }

        return match ((int) $pulsera->estado) {
            PulseraNfc::ESTADO_BLOQUEADA => 'Esta pulsera se encuentra bloqueada.',
            PulseraNfc::ESTADO_PERDIDA => 'Esta pulsera fue reportada como perdida.',
            PulseraNfc::ESTADO_DANADA => 'Esta pulsera fue reportada como dañada.',
            default => 'La información no está disponible en este momento.',
        };
    }

    private function telefonosEmergencia(mixed $numeros): array
    {
        if (!is_array($numeros)) {
            return [];
        }

        return array_values(array_filter($numeros, fn ($numero) => filled($numero)));
    }
}
