<?php

namespace App\Services;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\AvisoProgramado;
use App\Models\Inscripcion;
use App\Models\User;
use Illuminate\Support\Collection;

class AvisoProgramadoService
{
    /**
     * Encola un aviso por familia: titular de la cuenta y un único contacto adicional.
     */
    public function enviar(AvisoProgramado $aviso): int
    {
        $aviso->loadMissing(['grupo:id,nombre', 'subgrupo:id,grupo_id,nombre']);

        $inscripciones = Inscripcion::query()
            ->with(['hijo:id,user_id,nombres', 'hijo.contactosEmergencia', 'user:id,name,phone,rol'])
            ->where('grupo_id', $aviso->grupo_id)
            ->when($aviso->subgrupo_id, fn ($query, $subgrupoId) => $query->where('subgrupo_id', $subgrupoId))
            ->whereHas('user', fn ($query) => $query->where('rol', User::ROL_PADRE))
            ->get()
            ->groupBy('usuario_id');

        $enviados = 0;
        foreach ($inscripciones as $inscripcionesPadre) {
            $padre = $inscripcionesPadre->first()?->user;
            if (! $padre) {
                continue;
            }

            $hijosIds = $inscripcionesPadre->pluck('hijo_id')->map(fn ($id) => (int) $id)->values()->all();
            $hijoId = $hijosIds[0] ?? null;
            if (! $hijoId) {
                continue;
            }

            $nombresHijos = $inscripcionesPadre
                ->pluck('hijo.nombres')
                ->filter()
                ->unique()
                ->implode(', ');

            foreach ($this->destinatarios($inscripcionesPadre, $padre) as $destinatario) {
                $mensaje = WhatsAppService::armarMensajeSeguimiento(
                    $aviso->mensaje,
                    $destinatario['nombre'],
                    $nombresHijos,
                    $aviso->grupo?->nombre ?? '',
                    $aviso->subgrupo?->nombre ?? '',
                    (string) ($aviso->url_mapa ?? ''),
                );

                SendTrazabilidadWhatsAppJob::enqueue(
                    $hijoId,
                    $padre->id,
                    $destinatario['telefono'],
                    $aviso->mensaje,
                    $mensaje,
                    'aviso-programado',
                    $destinatario['tipo'],
                    $aviso->subgrupo_id,
                    $hijosIds,
                );
                $enviados++;
            }
        }

        return $enviados;
    }

    private function destinatarios(Collection $inscripcionesPadre, User $padre): array
    {
        $destinatarios = [];
        $telefonoPadre = WhatsAppService::formatPhoneE164((string) $padre->phone);
        if ($telefonoPadre !== '') {
            $destinatarios[$telefonoPadre] = [
                'nombre' => $padre->name,
                'telefono' => $telefonoPadre,
                'tipo' => 'padre',
            ];
        }

        $contactoPrincipal = $inscripcionesPadre
            ->flatMap(fn ($inscripcion) => $inscripcion->hijo?->contactosEmergencia ?? [])
            ->filter(fn ($contacto) => $contacto->recibe_notificaciones && filled($contacto->telefono))
            ->sortBy([['es_principal', 'desc'], ['id', 'asc']])
            ->first();

        if ($contactoPrincipal) {
            $telefono = WhatsAppService::formatPhoneE164((string) $contactoPrincipal->telefono);
            if ($telefono !== '' && ! isset($destinatarios[$telefono])) {
                $destinatarios[$telefono] = [
                    'nombre' => $contactoPrincipal->nombre,
                    'telefono' => $telefono,
                    'tipo' => 'emergencia',
                ];
            }
        }

        return array_values($destinatarios);
    }
}
