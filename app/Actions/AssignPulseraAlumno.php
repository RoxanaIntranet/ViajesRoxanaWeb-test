<?php

namespace App\Actions;

use App\Models\Hijo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssignPulseraAlumno
{
    public function toHijo(int $hijoId, ?int $pulseraId): void
    {
        DB::transaction(function () use ($hijoId, $pulseraId) {
            $hijo = Hijo::query()->lockForUpdate()->findOrFail($hijoId);
            // Solo se reemplaza la pulsera de muñeca; las etiquetas de maleta siguen en el alumno.
            $pulserasActuales = PulseraNfc::query()
                ->where('hijo_id', $hijo->id)
                ->where('tipo', PulseraNfc::TIPO_ALUMNO)
                ->lockForUpdate()
                ->get();
            $pulsera = $pulseraId
                ? PulseraNfc::query()->lockForUpdate()->findOrFail($pulseraId)
                : null;

            foreach ($pulserasActuales as $actual) {
                if (! $pulsera || ! $actual->is($pulsera)) {
                    $this->release($actual);
                }
            }

            if (! $pulsera) {
                return;
            }

            $this->assertAvailableForStudent($pulsera, $hijo->id);
            $this->assertHijoHasNoOtherBracelet($hijo->id, $pulsera->id);
            $this->persistStudentDestination($pulsera, $hijo->id, null);
        });
    }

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
                    'pulsera_id' => 'La plaza no está disponible para asignar una pulsera.',
                ]);
            }

            if ($participante->estado === Participante::ESTADO_VINCULADO) {
                if (! $participante->hijo_id) {
                    throw ValidationException::withMessages([
                        'pulsera_id' => 'La vinculación no tiene un hijo asociado.',
                    ]);
                }

                // Guardar reenvía la pulsera actual al agregar una maleta; toHijo acepta la misma o un recambio.
                $this->toHijo((int) $participante->hijo_id, $pulseraId);

                return;
            }

            $pulsera = PulseraNfc::query()->lockForUpdate()->findOrFail($pulseraId);
            $actuales = PulseraNfc::query()
                ->where('participante_id', $participante->id)
                ->where('tipo', PulseraNfc::TIPO_ALUMNO)
                ->lockForUpdate()
                ->get();

            foreach ($actuales as $actual) {
                if (! $actual->is($pulsera)) {
                    $this->release($actual);
                }
            }

            $this->assertAvailableForStudent($pulsera, null, $participante->id);
            $this->assertParticipanteHasNoOtherBracelet($participante->id, $pulsera->id);
            $this->persistStudentDestination($pulsera, null, $participante->id);
        });
    }

    public function updateInventoryDestination(
        int $pulseraId,
        string $nombre,
        int $estado,
        ?int $hijoId,
        ?int $participanteId
    ): void {
        DB::transaction(function () use (
            $pulseraId,
            $nombre,
            $estado,
            $hijoId,
            $participanteId
        ) {
            if ($hijoId && $participanteId) {
                throw ValidationException::withMessages([
                    'hijo_id' => 'Solo puedes asignar la pulsera a un alumno a la vez.',
                    'participante_id' => 'Solo puedes asignar la pulsera a un alumno a la vez.',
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

            $pulsera = PulseraNfc::query()->lockForUpdate()->findOrFail($pulseraId);
            $teniaDestino = $pulsera->tieneDestinoAsignado();

            if ($participanteId) {
                $this->assertParticipanteHasNoOtherBracelet($participanteId, $pulsera->id);
            }

            if ($hijoId) {
                $this->assertHijoHasNoOtherBracelet($hijoId, $pulsera->id);
            }

            $pulsera->fill([
                'nombre' => $nombre,
                'estado' => $estado,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'hijo_id' => $hijoId,
                'participante_id' => $participanteId,
                'equipaje_id' => null,
            ]);
            $pulsera->sincronizarEstadoConDestino($teniaDestino);
            $pulsera->save();
        });
    }

    public function transferToHijo(int $participanteId, int $hijoId): void
    {
        DB::transaction(function () use ($participanteId, $hijoId) {
            $pulseras = PulseraNfc::query()
                ->where('participante_id', $participanteId)
                ->lockForUpdate()
                ->get();

            foreach ($pulseras as $pulsera) {
                if ((int) $pulsera->tipo === PulseraNfc::TIPO_MALETA) {
                    $pulsera->update([
                        'hijo_id' => $hijoId,
                        'participante_id' => null,
                        'estado' => PulseraNfc::ESTADO_ASIGNADA,
                    ]);

                    continue;
                }

                $this->assertHijoHasNoOtherBracelet($hijoId, $pulsera->id);
                $this->persistStudentDestination($pulsera, $hijoId, null);
            }
        });
    }

    private function assertAvailableForStudent(
        PulseraNfc $pulsera,
        ?int $sameHijoId = null,
        ?int $sameParticipanteId = null
    ): void {
        $alreadyForSameStudent = ($sameHijoId
                && (int) $pulsera->hijo_id === $sameHijoId
                && ! $pulsera->participante_id
                && ! $pulsera->equipaje_id)
            || ($sameParticipanteId
                && (int) $pulsera->participante_id === $sameParticipanteId
                && ! $pulsera->hijo_id
                && ! $pulsera->equipaje_id);

        if ((int) $pulsera->tipo !== PulseraNfc::TIPO_ALUMNO
            || (! $alreadyForSameStudent
                && ((int) $pulsera->estado !== PulseraNfc::ESTADO_DISPONIBLE
                    || $pulsera->hijo_id
                    || $pulsera->participante_id
                    || $pulsera->equipaje_id))) {
            throw ValidationException::withMessages([
                'pulsera_id' => 'La pulsera seleccionada no está disponible.',
            ]);
        }
    }

    private function assertHijoHasNoOtherBracelet(int $hijoId, int $exceptPulseraId): void
    {
        if (PulseraNfc::query()
            ->where('hijo_id', $hijoId)
            ->where('tipo', PulseraNfc::TIPO_ALUMNO)
            ->whereKeyNot($exceptPulseraId)
            ->exists()) {
            throw ValidationException::withMessages([
                'pulsera_id' => 'El hijo ya tiene otra pulsera NFC asignada.',
            ]);
        }
    }

    private function assertParticipanteHasNoOtherBracelet(
        int $participanteId,
        int $exceptPulseraId
    ): void {
        if (PulseraNfc::query()
            ->where('participante_id', $participanteId)
            ->where('tipo', PulseraNfc::TIPO_ALUMNO)
            ->whereKeyNot($exceptPulseraId)
            ->exists()) {
            throw ValidationException::withMessages([
                'participante_id' => 'El participante pendiente ya tiene una pulsera NFC.',
            ]);
        }
    }

    private function persistStudentDestination(
        PulseraNfc $pulsera,
        ?int $hijoId,
        ?int $participanteId
    ): void {
        $pulsera->update([
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $hijoId,
            'participante_id' => $participanteId,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }

    private function release(PulseraNfc $pulsera): void
    {
        $pulsera->update([
            'hijo_id' => null,
            'participante_id' => null,
            'equipaje_id' => null,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ]);
    }
}
