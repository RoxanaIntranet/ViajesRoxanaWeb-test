<?php

namespace App\Actions;

use App\Models\Inscripcion;
use App\Models\Participante;
use App\Models\Subgrupo;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssignSubgrupo
{
    public function toParticipant(int $participanteId, ?int $subgrupoId): void
    {
        DB::transaction(function () use ($participanteId, $subgrupoId) {
            $subgrupo = $this->lockSubgrupo($subgrupoId);
            $participante = Participante::query()->lockForUpdate()->findOrFail($participanteId);

            $this->assignPendingParticipant($participante, $subgrupo);
        });
    }

    public function toInscription(int $inscripcionId, ?int $subgrupoId): void
    {
        DB::transaction(function () use ($inscripcionId, $subgrupoId) {
            $subgrupo = $this->lockSubgrupo($subgrupoId);
            $inscripcion = Inscripcion::query()->lockForUpdate()->findOrFail($inscripcionId);

            $this->assignInscription($inscripcion, $subgrupo);
        });
    }

    /**
     * El check-in recibe una plaza del padrón y resuelve dónde guardar según su estado.
     */
    public function operationalParticipant(int $participanteId, int $subgrupoId): Participante
    {
        return DB::transaction(function () use ($participanteId, $subgrupoId) {
            $subgrupo = $this->lockSubgrupo($subgrupoId);
            $participante = Participante::query()->lockForUpdate()->findOrFail($participanteId);

            if ($participante->estado === Participante::ESTADO_PENDIENTE) {
                $this->assignPendingParticipant($participante, $subgrupo);

                return $participante->refresh();
            }

            if ($participante->estado !== Participante::ESTADO_VINCULADO
                || ! $participante->inscripcion_id
                || ! $participante->hijo_id) {
                throw ValidationException::withMessages([
                    'subgrupo_id' => 'La plaza no está disponible para una asignación operativa.',
                ]);
            }

            $inscripcion = Inscripcion::query()
                ->lockForUpdate()
                ->find($participante->inscripcion_id);

            if (! $inscripcion) {
                throw ValidationException::withMessages([
                    'subgrupo_id' => 'La vinculación está incompleta. Revisa la inscripción antes del check-in.',
                ]);
            }

            $this->assignInscription($inscripcion, $subgrupo);

            return $participante->refresh();
        });
    }

    public function many(int $subgrupoId, array $inscripcionIds, array $participanteIds): void
    {
        DB::transaction(function () use ($subgrupoId, $inscripcionIds, $participanteIds) {
            $subgrupo = $this->lockSubgrupo($subgrupoId);

            if (! $subgrupo?->activo) {
                throw ValidationException::withMessages([
                    'inscripcion_ids' => 'El subgrupo no está activo.',
                ]);
            }

            $inscripciones = Inscripcion::query()
                ->whereKey($inscripcionIds)
                ->lockForUpdate()
                ->get();
            $participantes = Participante::query()
                ->whereKey($participanteIds)
                ->lockForUpdate()
                ->get();

            $this->validateBulkMembers(
                $subgrupo,
                $inscripciones,
                $participantes,
                $inscripcionIds,
                $participanteIds
            );

            $inscripcionesNuevas = $inscripciones->whereNull('subgrupo_id');
            $participantesNuevos = $participantes->whereNull('subgrupo_id');
            $capacityErrorKey = $inscripcionesNuevas->isEmpty()
                ? 'participante_ids'
                : 'inscripcion_ids';
            $this->assertCapacity(
                $subgrupo,
                $inscripcionesNuevas->count() + $participantesNuevos->count(),
                $capacityErrorKey
            );

            Inscripcion::query()
                ->whereKey($inscripcionesNuevas->modelKeys())
                ->update(['subgrupo_id' => $subgrupo->id]);
            Participante::query()
                ->whereIn('inscripcion_id', $inscripcionesNuevas->modelKeys())
                ->update(['subgrupo_id' => $subgrupo->id]);
            Participante::query()
                ->whereKey($participantesNuevos->modelKeys())
                ->update(['subgrupo_id' => $subgrupo->id]);
        });
    }

    private function assignPendingParticipant(Participante $participante, ?Subgrupo $subgrupo): void
    {
        if ($participante->estado !== Participante::ESTADO_PENDIENTE) {
            throw ValidationException::withMessages([
                'subgrupo_id' => 'Solo se puede organizar desde el padrón a participantes pendientes.',
            ]);
        }

        if (! $subgrupo) {
            $participante->update(['subgrupo_id' => null]);

            return;
        }

        $this->assertCompatible($subgrupo, $participante->grupo_id);

        if ((int) $participante->subgrupo_id !== (int) $subgrupo->id) {
            $this->assertCapacity($subgrupo);
        }

        $participante->update(['subgrupo_id' => $subgrupo->id]);
    }

    private function assignInscription(Inscripcion $inscripcion, ?Subgrupo $subgrupo): void
    {
        if (! $subgrupo) {
            $inscripcion->update(['subgrupo_id' => null]);
            Participante::query()
                ->where('inscripcion_id', $inscripcion->id)
                ->update(['subgrupo_id' => null]);

            return;
        }

        $this->assertCompatible($subgrupo, $inscripcion->grupo_id);

        if ((int) $inscripcion->subgrupo_id !== (int) $subgrupo->id) {
            $this->assertCapacity($subgrupo);
        }

        $inscripcion->update(['subgrupo_id' => $subgrupo->id]);
        Participante::query()
            ->where('inscripcion_id', $inscripcion->id)
            ->update(['subgrupo_id' => $subgrupo->id]);
    }

    private function assertCompatible(Subgrupo $subgrupo, int $grupoId): void
    {
        if (! $subgrupo->activo || (int) $subgrupo->grupo_id !== $grupoId) {
            throw ValidationException::withMessages([
                'subgrupo_id' => 'El subgrupo debe estar activo y pertenecer al mismo grupo.',
            ]);
        }
    }

    private function assertCapacity(
        Subgrupo $subgrupo,
        int $newPlaces = 1,
        string $errorKey = 'subgrupo_id'
    ): void {
        if ($subgrupo->ocupacionOperativa() + $newPlaces > $subgrupo->capacidad_maxima) {
            throw ValidationException::withMessages([
                $errorKey => 'El subgrupo no tiene cupos suficientes para esta asignación.',
            ]);
        }
    }

    private function lockSubgrupo(?int $subgrupoId): ?Subgrupo
    {
        return $subgrupoId
            ? Subgrupo::query()->lockForUpdate()->findOrFail($subgrupoId)
            : null;
    }

    private function validateBulkMembers(
        Subgrupo $subgrupo,
        $inscripciones,
        $participantes,
        array $inscripcionIds,
        array $participanteIds
    ): void {
        if ($inscripciones->count() !== count($inscripcionIds)
            || $inscripciones->contains(
                fn ($inscripcion) => (int) $inscripcion->grupo_id !== (int) $subgrupo->grupo_id
                    || ($inscripcion->subgrupo_id !== null
                        && (int) $inscripcion->subgrupo_id !== (int) $subgrupo->id)
            )) {
            throw ValidationException::withMessages([
                'inscripcion_ids' => 'Las inscripciones deben pertenecer al grupo y no estar asignadas a otro subgrupo.',
            ]);
        }

        if ($participantes->count() !== count($participanteIds)
            || $participantes->contains(
                fn ($participante) => (int) $participante->grupo_id !== (int) $subgrupo->grupo_id
                    || $participante->estado !== Participante::ESTADO_PENDIENTE
                    || ($participante->subgrupo_id !== null
                        && (int) $participante->subgrupo_id !== (int) $subgrupo->id)
            )) {
            throw ValidationException::withMessages([
                'participante_ids' => 'Los participantes deben estar pendientes, pertenecer al grupo y no tener otro subgrupo.',
            ]);
        }
    }
}
