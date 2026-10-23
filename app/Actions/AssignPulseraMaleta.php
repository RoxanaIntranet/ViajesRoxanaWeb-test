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
    public function toOperationalParticipant(Participante $participante, int $pulseraId, ?int $equipajeId = null): void
    {
        DB::transaction(function () use ($participante, $pulseraId, $equipajeId) {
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

            if ($equipajeId && $participante->estado !== Participante::ESTADO_VINCULADO) {
                throw ValidationException::withMessages([
                    'equipaje_id' => 'La ficha de maleta solo se vincula cuando el alumno ya está vinculado.',
                ]);
            }

            if ($participante->estado === Participante::ESTADO_VINCULADO) {
                if (! $participante->hijo_id) {
                    throw ValidationException::withMessages([
                        'pulsera_maleta_id' => 'La vinculación no tiene un hijo asociado.',
                    ]);
                }

                $this->assertStudentHasNoOtherLuggageTag($participante->hijo_id, null, $pulsera->id);
                $equipajeDestino = $pulsera->equipaje_id;

                if ($equipajeId) {
                    $equipaje = Equipaje::query()->lockForUpdate()->findOrFail($equipajeId);
                    $this->assertEquipajeAvailable($equipaje, $pulsera->id, $participante->hijo_id);
                    $equipajeDestino = $equipaje->id;
                }

                $this->persistLuggageDestination($pulsera, $participante->hijo_id, null, $equipajeDestino);

                return;
            }

            $this->assertStudentHasNoOtherLuggageTag(null, $participante->id, $pulsera->id);
            $this->persistLuggageDestination($pulsera, null, $participante->id, null);
        });
    }

    /**
     * La única etiqueta de maleta del alumno corresponde a su bodega de 23 kg.
     * La cabina no participa en la vinculación NFC.
     */
    public function linkUniquePendingTag(Equipaje $equipaje): void
    {
        if ((int) $equipaje->tip_maleta !== Equipaje::TIPO_BODEGA) {
            return;
        }

        DB::transaction(function () use ($equipaje) {
            $pendientes = PulseraNfc::query()
                ->where('tipo', PulseraNfc::TIPO_MALETA)
                ->where('hijo_id', $equipaje->hijo_id)
                ->whereNull('equipaje_id')
                ->lockForUpdate()
                ->get();

            if ($pendientes->count() !== 1) {
                return;
            }

            $sinChip = Equipaje::query()
                ->where('hijo_id', $equipaje->hijo_id)
                ->where('tip_maleta', Equipaje::TIPO_BODEGA)
                ->whereDoesntHave('pulseraNfc')
                ->lockForUpdate()
                ->count();

            if ($sinChip !== 1) {
                return;
            }

            $pendientes->first()->update([
                'equipaje_id' => $equipaje->id,
            ]);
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
            $this->assertStudentHasNoOtherLuggageTag($hijoId, $participanteId, $pulsera->id);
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
        if ((int) $equipaje->tip_maleta !== Equipaje::TIPO_BODEGA) {
            throw ValidationException::withMessages([
                'equipaje_id' => 'Solo se puede asignar la maleta de bodega de 23 kg.',
            ]);
        }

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

    private function assertStudentHasNoOtherLuggageTag(
        ?int $hijoId,
        ?int $participanteId,
        int $exceptPulseraId
    ): void {
        if (! $hijoId && ! $participanteId) {
            return;
        }

        if (PulseraNfc::query()
            ->where('tipo', PulseraNfc::TIPO_MALETA)
            ->when($hijoId, fn ($query) => $query->where('hijo_id', $hijoId))
            ->when($participanteId, fn ($query) => $query->where('participante_id', $participanteId))
            ->whereKeyNot($exceptPulseraId)
            ->exists()) {
            throw ValidationException::withMessages([
                'pulsera_maleta_id' => 'El alumno ya tiene una etiqueta NFC de maleta asignada.',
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
