<?php

namespace App\Actions;

use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Participante;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class VincularPreinscripcion
{
    public function __construct(private AssignPulseraAlumno $assignPulseraAlumno) {}

    public function matchingQuery(array $credentials): Builder
    {
        $query = Participante::query()
            ->where('doc_tipo', $credentials['doc_tipo'])
            ->where('doc_numero', $credentials['doc_numero']);

        if (filled($credentials['fecha_nacimiento'])) {
            return $query->where(function ($fechaQuery) use ($credentials) {
                $fechaQuery
                    ->whereDate('fecha_nacimiento', $credentials['fecha_nacimiento'])
                    ->orWhereNull('fecha_nacimiento');
            });
        }

        return $query->whereHas(
            'grupo',
            fn ($grupoQuery) => $grupoQuery->where('tipo_viaje', Grupo::TIPO_VIAJE_FULL_DAY)
        );
    }

    public function alreadyLinked(array $credentials, ?int $participanteId = null): bool
    {
        $participanteVinculado = $this->matchingQuery($credentials)
            ->vinculados()
            ->when($participanteId, fn ($query) => $query->whereKey($participanteId))
            ->exists();

        $hijoVinculado = Hijo::query()
            ->where('doc_tipo', $credentials['doc_tipo'])
            ->where('doc_numero', $credentials['doc_numero'])
            ->when(
                filled($credentials['fecha_nacimiento']),
                fn ($query) => $query->where(function ($fechaQuery) use ($credentials) {
                    $fechaQuery
                        ->whereDate('fecha_nacimiento', $credentials['fecha_nacimiento'])
                        ->orWhereNull('fecha_nacimiento');
                })
            )
            ->exists();

        return $participanteVinculado || $hijoVinculado;
    }

    public function execute(
        int $participanteId,
        array $credentials,
        User $parent
    ): Hijo {
        return DB::transaction(function () use ($participanteId, $credentials, $parent) {
            $participante = $this->matchingQuery($credentials)
                ->lockForUpdate()
                ->whereKey($participanteId)
                ->pendientes()
                ->first();

            if (! $participante) {
                if ($this->alreadyLinked($credentials, $participanteId)) {
                    throw new RuntimeException('already_linked');
                }

                throw ValidationException::withMessages([
                    'participante_id' => 'Esta pre-inscripción ya no está disponible para vincular.',
                ]);
            }

            $hijo = Hijo::create([
                'user_id' => $parent->id,
                ...$participante->datosParaHijo($credentials['fecha_nacimiento']),
            ]);

            $inscripcion = Inscripcion::create([
                'hijo_id' => $hijo->id,
                'paquete_id' => $participante->paquete_id,
                'grupo_id' => $participante->grupo_id,
                'subgrupo_id' => $participante->subgrupo_id,
                'habitacion' => $participante->habitacion,
                'pulsera_puesta' => $participante->pulsera_puesta,
                'pulsera_puesta_at' => $participante->pulsera_puesta_at,
                'usuario_id' => $parent->id,
            ]);

            $this->assignPulseraAlumno->transferToHijo($participante->id, $hijo->id);

            $updates = [
                'estado' => Participante::ESTADO_VINCULADO,
                'hijo_id' => $hijo->id,
                'usuario_id' => $parent->id,
                'inscripcion_id' => $inscripcion->id,
                'vinculado_at' => now(),
            ];

            if (! $participante->fecha_nacimiento && filled($credentials['fecha_nacimiento'])) {
                $updates['fecha_nacimiento'] = $credentials['fecha_nacimiento'];
            }

            $participante->update($updates);

            return $hijo->load('user');
        });
    }
}
