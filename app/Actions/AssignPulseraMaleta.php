<?php

namespace App\Actions;

use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssignPulseraMaleta
{
    public function toOperationalParticipant(Participante $participante, int $pulseraId): void
    {
        DB::transaction(function () use ($participante, $pulseraId) {
            $participante = Participante::query()
                ->lockForUpdate()
                ->findOrFail($participante->id);

            if (! in_array($participante->estado, [
                Participante::ESTADO_PENDIENTE,
                Participante::ESTADO_VINCULADO,
            ], true)) {
                throw ValidationException::withMessages([
                    'pulsera_maleta_id' => 'La plaza no está disponible para asignar una etiqueta de maleta.',
                ]);
            }

            $pulsera = PulseraNfc::query()->lockForUpdate()->findOrFail($pulseraId);
            $this->assertAvailableForLuggage($pulsera);

            if ($participante->estado === Participante::ESTADO_VINCULADO) {
                if (! $participante->hijo_id) {
                    throw ValidationException::withMessages([
                        'pulsera_maleta_id' => 'La vinculación no tiene un hijo asociado.',
                    ]);
                }

                $this->persistLuggageDestination($pulsera, $participante->hijo_id, null, $pulsera->equipaje_id);

                return;
            }

            $this->persistLuggageDestination($pulsera, null, $participante->id, $pulsera->equipaje_id);
        });
    }

    public function updateInventoryDestination(
        int $pulseraId,
        string $nombre,
        int $estado,
        ?int $hijoId,
        ?int $participanteId,
        ?int $equipajeId
    ): void {
        DB::transaction(function () use (
            $pulseraId,
            $nombre,
            $estado,
            $hijoId,
            $participanteId,
            $equipajeId
        ) {
            if ($hijoId && $participanteId) {
                throw ValidationException::withMessages([
                    'hijo_id' => 'Solo puedes asignar la pulsera a un alumno a la vez.',
                    'participante_id' => 'Solo puedes asignar la pulsera a un alumno a la vez.',
                ]);
            }

            if ($participanteId && $equipajeId) {
                throw ValidationException::withMessages([
                    'equipaje_id' => 'La ficha de maleta solo se vincula cuando el alumno ya está vinculado.',
                ]);
            }

            if ($participanteId) {
                $participante = Participante::query()
                    ->lockForUpdate()
                    ->findOrFail($participanteId);

                if ($participante->estado !== Participante::ESTADO_PENDIENTE) {
                    throw ValidationException::withMessages([
                        'participante_id' => 'Solo se puede asignar a un preinscrito pendiente.',
                    ]);
                }
            }

            if ($hijoId) {
                Hijo::query()->lockForUpdate()->findOrFail($hijoId);
            }

            if ($equipajeId) {
                $equipaje = Equipaje::query()->lockForUpdate()->findOrFail($equipajeId);
                $this->assertEquipajeAvailable($equipaje, $pulseraId, $hijoId);
                $hijoId = $hijoId ?: $equipaje->hijo_id;
            }

            $pulsera = PulseraNfc::query()->lockForUpdate()->findOrFail($pulseraId);
            $teniaDestino = $pulsera->tieneDestinoAsignado();

            $pulsera->fill([
                'nombre' => $nombre,
                'estado' => $estado,
                'tipo' => PulseraNfc::TIPO_MALETA,
                'hijo_id' => $hijoId,
                'participante_id' => $participanteId,
                'equipaje_id' => $equipajeId,
            ]);
            $pulsera->sincronizarEstadoConDestino($teniaDestino);
            $pulsera->save();
        });
    }

    private function assertAvailableForLuggage(PulseraNfc $pulsera): void
    {
        $sinDestino = ! $pulsera->hijo_id
            && ! $pulsera->participante_id
            && ! $pulsera->equipaje_id;

        if ((int) $pulsera->estado !== PulseraNfc::ESTADO_DISPONIBLE || ! $sinDestino) {
            throw ValidationException::withMessages([
                'pulsera_maleta_id' => 'La etiqueta de maleta seleccionada no está disponible.',
            ]);
        }
    }

    private function assertEquipajeAvailable(Equipaje $equipaje, int $exceptPulseraId, ?int $hijoId): void
    {
        if ($hijoId && (int) $equipaje->hijo_id !== $hijoId) {
            throw ValidationException::withMessages([
                'equipaje_id' => 'La maleta no pertenece al alumno seleccionado.',
            ]);
        }

        $existeOtraPulsera = PulseraNfc::query()
            ->where('equipaje_id', $equipaje->id)
            ->whereKeyNot($exceptPulseraId)
            ->exists();

        if ($existeOtraPulsera) {
            throw ValidationException::withMessages([
                'equipaje_id' => 'La maleta seleccionada ya tiene una ficha NFC asignada.',
            ]);
        }
    }

    private function persistLuggageDestination(
        PulseraNfc $pulsera,
        ?int $hijoId,
        ?int $participanteId,
        ?int $equipajeId
    ): void {
        $pulsera->update([
            'tipo' => PulseraNfc::TIPO_MALETA,
            'hijo_id' => $hijoId,
            'participante_id' => $participanteId,
            'equipaje_id' => $equipajeId,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }
}
