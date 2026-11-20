<?php

namespace App\Services;

use App\Jobs\SendNfcEnvioProgramadoJob;
use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NfcAvisoSubgrupo;
use App\Models\NfcEnvioProgramado;
use App\Models\PresenciaViaje;
use App\Models\Subgrupo;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class NfcItinerarioAvisoService
{
    public function __construct(private NfcAutomaticModeService $automatico) {}

    /**
     * Enciende este mensaje solo en los subgrupos marcados.
     * Los buses que no vienen en la lista conservan el aviso que ya tenían.
     *
     * @param  list<int>  $subgrupoIds
     */
    public function activar(Grupo $grupo, GrupoItinerario $item, array $subgrupoIds, string $visibility, User $user): int
    {
        $this->mismoGrupo($grupo, $item);
        $ids = $this->subgruposDelGrupo($grupo, $subgrupoIds);

        // El padre usa esta visibilidad para saber en qué lista aparece el título.
        if ($item->visibility !== $visibility) {
            $item->update(['visibility' => $visibility]);
        }

        foreach ($ids as $subgrupoId) {
            NfcAvisoSubgrupo::query()->updateOrCreate(
                ['subgrupo_id' => $subgrupoId],
                [
                    'grupo_id' => $grupo->id,
                    'grupo_itinerario_id' => $item->id,
                    'visibility' => $visibility,
                    'user_id' => $user->id,
                ],
            );
        }

        return $ids->count();
    }

    /**
     * Apaga este mensaje solo en los subgrupos marcados que lo tienen vivo.
     * Un bus con otro aviso no se toca.
     *
     * @param  list<int>  $subgrupoIds
     */
    public function desactivar(Grupo $grupo, GrupoItinerario $item, array $subgrupoIds): int
    {
        $this->mismoGrupo($grupo, $item);
        $ids = $this->subgruposDelGrupo($grupo, $subgrupoIds);

        return NfcAvisoSubgrupo::query()
            ->where('grupo_id', $grupo->id)
            ->where('grupo_itinerario_id', $item->id)
            ->whereIn('subgrupo_id', $ids)
            ->delete();
    }

    public function quitar(Grupo $grupo, Subgrupo $subgrupo): void
    {
        if ((int) $subgrupo->grupo_id !== (int) $grupo->id) {
            throw ValidationException::withMessages([
                'subgrupo' => 'Ese subgrupo no pertenece a este grupo.',
            ]);
        }

        NfcAvisoSubgrupo::query()
            ->where('grupo_id', $grupo->id)
            ->where('subgrupo_id', $subgrupo->id)
            ->delete();
    }

    /**
     * Manda el mensaje ahora, sin cambiar lo que el escaneo enviará después.
     *
     * @param  list<int>  $subgrupoIds
     * @return array{enviados:int,duplicados:int,ausentes:int,omitidos:int}
     */
    public function enviarSubgrupos(
        Grupo $grupo,
        GrupoItinerario $item,
        array $subgrupoIds,
        string $visibility,
        User $user,
        bool $forceResend = false,
        string $alcance = 'subgrupo',
    ): array {
        $this->mismoGrupo($grupo, $item);
        $ids = $this->subgruposDelGrupo($grupo, $subgrupoIds);

        $inscripciones = Inscripcion::query()
            ->with(['hijo.user', 'hijo.contactosEmergencia', 'grupo', 'subgrupo'])
            ->where('grupo_id', $grupo->id)
            ->whereIn('subgrupo_id', $ids)
            ->whereNotNull('hijo_id')
            ->get();

        $omitidos = 0;
        if ($alcance === 'asistieron') {
            // Solo la lista de hoy en Monitoreo. Sin fila, o con Faltó / No asistió, no entra.
            $asistieron = PresenciaViaje::query()
                ->whereIn('subgrupo_id', $ids)
                ->whereDate('fecha', today())
                ->where('estado', PresenciaViaje::ASISTIO)
                ->whereNotNull('hijo_id')
                ->pluck('hijo_id');

            $omitidos = $inscripciones->whereNotIn('hijo_id', $asistieron)->count();
            $inscripciones = $inscripciones->whereIn('hijo_id', $asistieron)->values();
        }

        $conteo = $this->enviarInscripciones($item, $visibility, $inscripciones, $user, $forceResend);
        $conteo['omitidos'] = $omitidos;

        return $conteo;
    }

    /**
     * Un alumno, una vez. No cambia el aviso vivo de su bus.
     *
     * @return array{status:string,mode:array,message:string}
     */
    public function enviarAlumno(Grupo $grupo, GrupoItinerario $item, Hijo $hijo, string $visibility, User $user, bool $forceResend = false): array
    {
        $this->mismoGrupo($grupo, $item);

        $inscripcion = Inscripcion::query()
            ->with(['hijo.user', 'hijo.contactosEmergencia', 'grupo', 'subgrupo'])
            ->where('grupo_id', $grupo->id)
            ->where('hijo_id', $hijo->id)
            ->first();

        if (! $inscripcion) {
            throw ValidationException::withMessages([
                'hijo_id' => 'Ese alumno no está inscrito en este grupo.',
            ]);
        }

        return $this->automatico->dispatchItinerario($item, $visibility, $inscripcion->hijo, $user, null, $inscripcion, $forceResend);
    }

    /**
     * @param  Collection<int, Inscripcion>  $inscripciones
     * @return array{enviados:int,duplicados:int,ausentes:int}
     */
    private function enviarInscripciones(GrupoItinerario $item, string $visibility, Collection $inscripciones, User $user, bool $forceResend): array
    {
        $enviados = 0;
        $duplicados = 0;
        $ausentes = 0;

        foreach ($inscripciones as $inscripcion) {
            if (! $inscripcion->hijo) {
                continue;
            }

            $resultado = $this->automatico->dispatchItinerario(
                $item,
                $visibility,
                $inscripcion->hijo,
                $user,
                null,
                $inscripcion,
                $forceResend,
            );

            if (in_array($resultado['status'], ['queued', 'skipped', 'recorded', 'failed'], true)) {
                $enviados++;
            } elseif ($resultado['status'] === 'duplicate') {
                $duplicados++;
            } else {
                $ausentes++;
            }
        }

        return compact('enviados', 'duplicados', 'ausentes');
    }

    /**
     * Deja el mensaje armado para una hora. No enciende el aviso que sale al escanear.
     *
     * @param  list<int>  $subgrupoIds
     */
    public function programar(
        Grupo $grupo,
        GrupoItinerario $item,
        array $subgrupoIds,
        string $visibility,
        string $alcance,
        Carbon $cuando,
        User $user,
    ): NfcEnvioProgramado {
        $this->mismoGrupo($grupo, $item);
        $ids = $this->subgruposDelGrupo($grupo, $subgrupoIds);

        // El admin escribe la hora de Perú. Se compara con ese reloj, no con el del celular.
        $horaPeru = $cuando->copy()->timezone('America/Lima');
        if ($horaPeru->lessThanOrEqualTo(now('America/Lima'))) {
            throw ValidationException::withMessages([
                'programado_para' => 'Elige una hora de Perú que todavía no haya pasado.',
            ]);
        }

        $envio = NfcEnvioProgramado::create([
            'grupo_id' => $grupo->id,
            'grupo_itinerario_id' => $item->id,
            'visibility' => $visibility,
            'alcance' => $alcance,
            'subgrupo_ids' => $ids->all(),
            'programado_para' => $horaPeru->copy()->timezone(config('app.timezone')),
            'created_by' => $user->id,
        ]);

        // En DigitalOcean solo está vivo queue:work. Este job espera en la cola
        // hasta la hora de Perú y entonces encola los WhatsApp. El scheduler
        // sigue como respaldo si el worker no estaba al guardar la alarma.
        SendNfcEnvioProgramadoJob::dispatch($envio->id)
            ->delay($horaPeru)
            ->afterCommit();

        return $envio;
    }

    /**
     * Reclama la alarma y encola el mismo WhatsApp que «Enviar ahora».
     * El job demorado y el comando cada minuto pueden coincidir: solo uno envía.
     */
    public function procesarProgramado(NfcEnvioProgramado $fila): void
    {
        $reclamada = DB::transaction(function () use ($fila) {
            $locked = NfcEnvioProgramado::query()
                ->whereKey($fila->id)
                ->where('estado', NfcEnvioProgramado::ESTADO_PROGRAMADO)
                ->where('programado_para', '<=', now())
                ->lockForUpdate()
                ->first();

            if (! $locked) {
                return null;
            }

            $locked->update(['estado' => NfcEnvioProgramado::ESTADO_PROCESANDO]);

            return $locked;
        });

        if (! $reclamada) {
            return;
        }

        try {
            $reclamada->loadMissing(['grupo', 'itinerario', 'creator']);
            $user = $reclamada->creator;

            if (! $user || ! $reclamada->grupo || ! $reclamada->itinerario) {
                $reclamada->update([
                    'estado' => NfcEnvioProgramado::ESTADO_FALLO,
                    'error' => 'La alarma ya no tiene grupo, mensaje o administrador.',
                    'procesado_at' => now(),
                ]);

                return;
            }

            $conteo = $this->enviarSubgrupos(
                $reclamada->grupo,
                $reclamada->itinerario,
                array_map('intval', $reclamada->subgrupo_ids ?? []),
                $reclamada->visibility,
                $user,
                false,
                $reclamada->alcance ?: 'subgrupo',
            );

            $reclamada->update([
                'estado' => NfcEnvioProgramado::ESTADO_ENVIADO,
                'enviados' => $conteo['enviados'],
                'duplicados' => $conteo['duplicados'],
                'ausentes' => $conteo['ausentes'],
                'omitidos' => $conteo['omitidos'],
                'procesado_at' => now(),
            ]);
        } catch (Throwable $exception) {
            report($exception);
            $reclamada->update([
                'estado' => NfcEnvioProgramado::ESTADO_FALLO,
                'error' => $exception->getMessage(),
                'procesado_at' => now(),
            ]);
        }
    }

    public function cancelar(Grupo $grupo, NfcEnvioProgramado $envio): void
    {
        if ((int) $envio->grupo_id !== (int) $grupo->id) {
            abort(404);
        }

        if ($envio->estado !== NfcEnvioProgramado::ESTADO_PROGRAMADO) {
            throw ValidationException::withMessages([
                'envio' => 'Esta alarma ya no se puede cancelar.',
            ]);
        }

        $envio->update([
            'estado' => NfcEnvioProgramado::ESTADO_CANCELADO,
            'cancelado_at' => now(),
        ]);
    }

    private function mismoGrupo(Grupo $grupo, GrupoItinerario $item): void
    {
        if ((int) $item->grupo_id !== (int) $grupo->id) {
            throw ValidationException::withMessages([
                'grupo_itinerario_id' => 'Ese mensaje no pertenece al itinerario de este grupo.',
            ]);
        }
    }

    /**
     * @param  list<int>  $subgrupoIds
     * @return Collection<int, int>
     */
    private function subgruposDelGrupo(Grupo $grupo, array $subgrupoIds): Collection
    {
        $ids = Subgrupo::query()
            ->where('grupo_id', $grupo->id)
            ->whereIn('id', $subgrupoIds)
            ->pluck('id');

        if ($ids->count() !== count(array_unique($subgrupoIds))) {
            throw ValidationException::withMessages([
                'subgrupo_ids' => 'Elige subgrupos de este grupo.',
            ]);
        }

        if ($ids->isEmpty()) {
            throw ValidationException::withMessages([
                'subgrupo_ids' => 'Marca al menos un subgrupo.',
            ]);
        }

        return $ids->map(fn ($id) => (int) $id)->values();
    }
}
