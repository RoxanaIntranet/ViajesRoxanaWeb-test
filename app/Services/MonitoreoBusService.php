<?php

namespace App\Services;

use App\Models\ContactoEmergencia;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\Notificacion;
use App\Models\NutricionFicha;
use App\Models\Participante;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\Subgrupo;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class MonitoreoBusService
{
    /**
     * Lista de un subgrupo para el día de hoy.
     * Cuatro consultas: alumnos, plazas pendientes, presencia y avisos.
     *
     * @return list<array<string, mixed>>
     */
    public function alumnos(Subgrupo $subgrupo): array
    {
        $subgrupo->loadMissing('grupo:id,nombre,ver_fichas,fecha_inicio,fecha_fin');
        $verFichas = (bool) $subgrupo->grupo?->ver_fichas;

        $inscripciones = Inscripcion::query()
            ->where('subgrupo_id', $subgrupo->id)
            ->whereHas('hijo')
            ->with([
                'hijo' => function ($query) {
                    $query->withCount(['equipajes', 'pulserasMaleta'])
                        ->with([
                            'user:id,name,phone',
                            'contactosEmergencia:id,hijo_id,nombre,telefono,recibe_notificaciones,es_principal',
                            'saludFicha:id,hijo_id,grupo_sanguineo,factor_rh,tratamientos_actuales,enfermedades_preexistentes,alergias_medicas,porcentaje_salud',
                            'nutricionFicha:id,hijo_id,alimento_alergia',
                            'pulseraNfc:id,hijo_id,tipo,estado',
                        ]);
                },
            ])
            ->get();

        $pendientes = Participante::query()
            ->where('subgrupo_id', $subgrupo->id)
            ->where('estado', Participante::ESTADO_PENDIENTE)
            ->with('pulseraNfc:id,participante_id,tipo,estado')
            ->withCount('pulserasMaleta')
            ->get();

        $presencias = PresenciaViaje::query()
            ->where('subgrupo_id', $subgrupo->id)
            ->whereDate('fecha', Carbon::today()->toDateString())
            ->get();

        $avisos = Notificacion::query()
            ->where('subgrupo_id', $subgrupo->id)
            ->whereDate('created_at', Carbon::today())
            ->whereIn('contexto', ['trazabilidad', 'ficha-publica-nfc'])
            ->orderByDesc('id')
            ->get();

        $filas = $inscripciones
            ->map(fn (Inscripcion $inscripcion) => $this->filaHijo($inscripcion, $verFichas, $presencias, $avisos))
            ->concat($pendientes->map(fn (Participante $participante) => $this->filaPendiente($participante, $presencias)))
            ->filter()
            ->values();

        return $filas
            ->sortBy(fn (array $fila) => sprintf(
                '%d-%d-%s',
                ($fila['salud']['alerta'] || $fila['salud']['ficha_vacia']) ? 0 : 1,
                $this->ordenPresencia($fila['presencia']),
                mb_strtolower((string) $fila['nombre']),
            ))
            ->values()
            ->all();
    }

    private function filaHijo(Inscripcion $inscripcion, bool $verFichas, Collection $presencias, Collection $avisos): array
    {
        $hijo = $inscripcion->hijo;
        $presencia = $presencias->firstWhere('hijo_id', $hijo->id);
        $ausenteViaje = $inscripcion->trip_attendance_status === Inscripcion::NO_ASISTE_VIAJE;
        $telefonoPadre = WhatsAppService::formatPhoneE164((string) ($hijo->user?->phone ?? ''));
        $padre = $this->estadoDeTelefono($avisos, $hijo->id, $telefonoPadre);
        $emergencias = $this->emergencias($hijo, $avisos, $telefonoPadre, $padre['estado']);

        return [
            'clave' => 'hijo-'.$hijo->id,
            'tipo' => 'hijo',
            'id' => $hijo->id,
            'nombre' => $hijo->nombres,
            'vinculado' => true,
            'presencia' => $presencia?->estado
                ?? ($ausenteViaje ? PresenciaViaje::NO_ASISTIO : PresenciaViaje::SIN_CONFIRMAR),
            'presencia_guardada' => $presencia !== null,
            'ausente_viaje' => $ausenteViaje,
            'presencia_hora' => $presencia?->updated_at?->timezone(config('app.timezone'))->format('H:i'),
            'padre' => [
                'estado' => $padre['estado'],
                'nombre' => $hijo->user?->name,
                'telefono' => $hijo->user?->phone,
            ],
            'emergencias' => $emergencias['filas'],
            'emergencia_resumen' => $emergencias['resumen'],
            'ultimo_padre' => $padre['aviso'] ? $this->avisoPublico($padre['aviso']) : null,
            'salud' => $this->salud($hijo->saludFicha, $hijo->nutricionFicha, $verFichas),
            'tiene_pulsera' => (int) $hijo->pulseraNfc?->estado === PulseraNfc::ESTADO_ASIGNADA,
            'maletas' => (int) ($hijo->equipajes_count ?? 0),
            'etiquetas_maleta' => (int) ($hijo->pulseras_maleta_count ?? 0),
        ];
    }

    private function filaPendiente(Participante $participante, Collection $presencias): array
    {
        $presencia = $presencias->firstWhere('participante_id', $participante->id);

        return [
            'clave' => 'participante-'.$participante->id,
            'tipo' => 'participante',
            'id' => $participante->id,
            'nombre' => $participante->nombres,
            'vinculado' => false,
            'presencia' => $presencia?->estado ?? PresenciaViaje::SIN_CONFIRMAR,
            'presencia_guardada' => $presencia !== null,
            'ausente_viaje' => false,
            'presencia_hora' => $presencia?->updated_at?->timezone(config('app.timezone'))->format('H:i'),
            'padre' => [
                'estado' => 'sin_vincular',
                'nombre' => null,
                'telefono' => null,
            ],
            'emergencias' => [],
            'emergencia_resumen' => 'sin_vincular',
            'ultimo_padre' => null,
            'salud' => [
                'alerta' => false,
                'ficha_vacia' => false,
                'etiquetas' => [],
                'detalle' => [],
                'sangre' => null,
            ],
            'tiene_pulsera' => (int) $participante->pulseraNfc?->estado === PulseraNfc::ESTADO_ASIGNADA,
            'maletas' => 0,
            'etiquetas_maleta' => (int) ($participante->pulseras_maleta_count ?? 0),
        ];
    }

    /**
     * @return array{estado: string, aviso: ?Notificacion}
     */
    private function estadoDeTelefono(Collection $avisos, int $hijoId, string $telefono): array
    {
        if ($telefono === '') {
            return ['estado' => 'sin_numero', 'aviso' => null];
        }

        $aviso = $avisos->first(function (Notificacion $aviso) use ($hijoId, $telefono) {
            return $this->cubre($aviso, $hijoId)
                && WhatsAppService::formatPhoneE164((string) $aviso->celular) === $telefono;
        });

        if (! $aviso) {
            return ['estado' => 'sin_enviar', 'aviso' => null];
        }

        return ['estado' => (string) $aviso->estado, 'aviso' => $aviso];
    }

    /**
     * @return array{filas: list<array<string, mixed>>, resumen: string}
     */
    private function emergencias(Hijo $hijo, Collection $avisos, string $telefonoPadre, string $estadoPadre): array
    {
        $contactos = $hijo->contactosEmergencia
            ->filter(fn (ContactoEmergencia $contacto) => filled($contacto->telefono))
            ->values();

        if ($contactos->isEmpty()) {
            $numeros = collect($hijo->telefonosEmergencia())
                ->filter(fn ($telefono) => filled($telefono))
                ->values();

            if ($numeros->isEmpty()) {
                return ['filas' => [], 'resumen' => 'sin_numero'];
            }

            $contactos = $numeros->map(fn ($telefono) => new ContactoEmergencia([
                'nombre' => 'Emergencia',
                'telefono' => $telefono,
                'recibe_notificaciones' => true,
            ]));
        }

        $filas = $contactos->map(function (ContactoEmergencia $contacto) use ($avisos, $hijo, $telefonoPadre, $estadoPadre) {
            $telefono = WhatsAppService::formatPhoneE164((string) $contacto->telefono);
            $mismoNumero = $telefono !== '' && $telefono === $telefonoPadre;

            if (! $contacto->recibe_notificaciones) {
                $estado = 'no_recibe';
            } elseif ($mismoNumero) {
                $estado = 'mismo_numero';
            } else {
                $estado = $this->estadoDeTelefono($avisos, $hijo->id, $telefono)['estado'];
            }

            return [
                'nombre' => $contacto->nombre,
                'telefono' => $contacto->telefono,
                'estado' => $estado,
                'estado_padre' => $mismoNumero ? $estadoPadre : null,
            ];
        })->values()->all();

        return [
            'filas' => $filas,
            'resumen' => $this->resumenEmergencia($filas),
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $filas
     */
    private function resumenEmergencia(array $filas): string
    {
        if ($filas === []) {
            return 'sin_numero';
        }

        $queReciben = array_values(array_filter(
            $filas,
            fn (array $fila) => ! in_array($fila['estado'], ['no_recibe'], true)
        ));

        if ($queReciben === []) {
            return 'no_recibe';
        }

        $estados = array_map(function (array $fila) {
            if ($fila['estado'] === 'mismo_numero') {
                return $fila['estado_padre'] ?: 'sin_enviar';
            }

            return $fila['estado'];
        }, $queReciben);

        if (in_array('fallo', $estados, true)) {
            return 'fallo';
        }

        if (in_array('encolado', $estados, true)) {
            return 'encolado';
        }

        $enviados = count(array_filter($estados, fn ($estado) => $estado === 'enviado'));

        if ($enviados === count($estados)) {
            return 'enviado';
        }

        if ($enviados > 0) {
            return 'parcial';
        }

        if (count($estados) === 1 && $estados[0] === 'sin_numero') {
            return 'sin_numero';
        }

        return 'sin_enviar';
    }

    private function cubre(Notificacion $aviso, int $hijoId): bool
    {
        $ids = $aviso->hijos_ids;

        if (is_array($ids) && $ids !== []) {
            return in_array($hijoId, array_map('intval', $ids), true);
        }

        return (int) $aviso->hijo_id === $hijoId;
    }

    /**
     * @return array<string, mixed>
     */
    private function avisoPublico(Notificacion $aviso): array
    {
        return [
            'mensaje' => $aviso->mensaje,
            'estado' => $aviso->estado,
            'hora' => $aviso->created_at?->timezone(config('app.timezone'))->format('H:i'),
            'origen' => match ($aviso->contexto) {
                'ficha-publica-nfc' => 'Escaneo',
                'trazabilidad' => 'Envío del subgrupo',
                default => 'Aviso',
            },
            'destinatario' => $aviso->destinatario,
            'telefono' => $aviso->celular,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function salud(?SaludFicha $salud, ?NutricionFicha $nutricion, bool $verFichas): array
    {
        $etiquetas = $salud?->etiquetasAlerta() ?? [];
        $alergiaComida = $nutricion?->etiquetaAlergia();

        if ($alergiaComida) {
            $etiquetas[] = $alergiaComida;
        }

        $etiquetas = array_values(array_unique($etiquetas));
        $detalle = $this->detalleSalud($salud, $alergiaComida);
        $sangre = $this->sangre($salud);
        $porcentaje = (int) ($salud?->porcentaje_salud ?? 0);
        $fichaVacia = $verFichas && $etiquetas === [] && $porcentaje === 0 && $sangre === null;

        return [
            'alerta' => $etiquetas !== [],
            'ficha_vacia' => $fichaVacia,
            'etiquetas' => $etiquetas,
            'detalle' => $detalle,
            'sangre' => $sangre,
        ];
    }

    /**
     * @return list<array{tipo: string, texto: string}>
     */
    private function detalleSalud(?SaludFicha $salud, ?string $alergiaComida): array
    {
        $lineas = [];

        foreach ($salud?->tratamientos_actuales ?? [] as $fila) {
            $texto = $this->unir($fila['condicion_medica'] ?? null, $fila['medicamento'] ?? null);
            if ($texto !== '') {
                $lineas[] = ['tipo' => 'Tratamiento', 'texto' => $texto];
            }
        }

        foreach ($salud?->enfermedades_preexistentes ?? [] as $fila) {
            $texto = $this->unir($fila['enfermedad'] ?? null, $fila['medicamento'] ?? null);
            if ($texto !== '') {
                $lineas[] = ['tipo' => 'Enfermedad', 'texto' => $texto];
            }
        }

        foreach ($salud?->alergias_medicas ?? [] as $fila) {
            $texto = $this->unir($fila['alergia'] ?? null, $fila['medicamento_control'] ?? null);
            if ($texto !== '') {
                $lineas[] = ['tipo' => 'Alergia', 'texto' => $texto];
            }
        }

        if ($alergiaComida) {
            $lineas[] = ['tipo' => 'Alimentación', 'texto' => $alergiaComida];
        }

        return $lineas;
    }

    private function sangre(?SaludFicha $salud): ?string
    {
        $grupo = trim((string) ($salud?->grupo_sanguineo ?? ''));

        if ($grupo === '') {
            return null;
        }

        return $grupo.trim((string) ($salud?->factor_rh ?? ''));
    }

    private function unir(mixed ...$partes): string
    {
        return collect($partes)
            ->map(fn ($parte) => trim((string) $parte))
            ->filter()
            ->implode(' · ');
    }

    private function ordenPresencia(string $estado): int
    {
        return match ($estado) {
            PresenciaViaje::SIN_CONFIRMAR => 0,
            PresenciaViaje::FALTO => 1,
            PresenciaViaje::NO_ASISTIO => 2,
            PresenciaViaje::ASISTIO => 3,
            default => 4,
        };
    }
}
