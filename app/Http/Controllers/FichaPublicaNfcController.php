<?php

namespace App\Http\Controllers;

use App\Models\Notificacion;
use App\Models\NutricionFicha;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

class FichaPublicaNfcController extends Controller
{
    /**
     * Ficha pública al escanear la pulsera NFC.
     * Visitante anónimo: datos básicos de identificación y contacto.
     * Usuario autenticado: además, información médica de emergencia.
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
                'autenticado' => auth()->check(),
                'puede_ver_nutricion' => $this->puedeVerNutricion(),
                'motivo' => $this->motivoNoDisponible($pulsera),
            ]);
        }

        // Solo cargamos la ficha de salud si hay sesión: evita filtrar datos médicos al público.
        $autenticado = auth()->check();
        $puedeVerNutricion = $this->puedeVerNutricion();

        $relaciones = [
            'inscripciones' => fn ($query) => $query
                ->latest()
                ->limit(1)
                // tc = Tour Coordinador del subgrupo (User.phone para la llamada de emergencia)
                ->with(['grupo.paquete', 'subgrupo.tc', 'paquete']),
        ];

        if ($autenticado) {
            $relaciones[] = 'saludFicha';
        }

        if ($puedeVerNutricion) {
            $relaciones[] = 'nutricionFicha';
        }

        $hijo = $pulsera->hijo()
            ->with($relaciones)
            ->first([
                'id',
                'nombres',
                'fecha_nacimiento',
                'nums_emergencia',
                'pasatiempos',
                'deportes',
                'plato_favorito',
                'color_favorito',
            ]);

        $inscripcion = $hijo->inscripciones->first();

        return Inertia::render('FichaPublicaNfc/Show', [
            'disponible' => true,
            'autenticado' => $autenticado,
            'puede_ver_nutricion' => $puedeVerNutricion,
            'token' => strtoupper($token),
            'ficha' => [
                'nombre_completo' => $hijo->nombres,
                'fecha_nacimiento' => $hijo->fecha_nacimiento?->format('Y-m-d'),
                'telefonos_emergencia' => $this->telefonosEmergencia($hijo->nums_emergencia),
                'pasatiempos' => $hijo->pasatiempos,
                'deportes' => $hijo->deportes,
                'plato_favorito' => $hijo->plato_favorito,
                'color_favorito' => $hijo->color_favorito,
                'viaje' => $this->datosViaje($inscripcion),
                // null para anónimos: el frontend no muestra MedicalCard
                'salud' => $autenticado ? $this->datosSalud($hijo->saludFicha) : null,
                // Solo admin y doctores: el frontend no muestra NutritionCard
                'nutricion' => $puedeVerNutricion ? $this->datosNutricion($hijo->nutricionFicha) : null,
            ],
        ]);
    }

    /**
     * Registra una solicitud de asistencia/incidente desde la ficha pública NFC.
     * Solo persiste en BD (módulo de notificaciones pendiente).
     */
    public function solicitarAsistencia(Request $request, string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (!$pulsera) {
            return response()->json(['message' => 'Pulsera no encontrada.'], 404);
        }

        if (!$this->puedeMostrarFicha($pulsera)) {
            return response()->json(['message' => $this->motivoNoDisponible($pulsera)], 422);
        }

        $validated = $request->validate([
            'descripcion' => ['nullable', 'string', 'max:500'],
        ]);

        $hijo = $pulsera->hijo()->with('user')->first();

        if (!$hijo) {
            return response()->json(['message' => 'Participante no encontrado.'], 404);
        }

        $descripcion = trim($validated['descripcion'] ?? '');
        $mensaje = $descripcion !== ''
            ? "Solicitud de asistencia por NFC: - {$hijo->nombres}: {$descripcion}"
            : "Solicitud de asistencia por NFC: - {$hijo->nombres} reporta una emergencia o incidente.";

        $telefonosEmergencia = $this->telefonosEmergencia($hijo->nums_emergencia);
        $celular = $hijo->user?->phone ?? ($telefonosEmergencia[0] ?? 'N/D');

        Notificacion::create([
            'hijo_id' => $hijo->id,
            'user_id' => $hijo->user_id,
            'mensaje' => $mensaje,
            'celular' => $celular,
            'estado' => 'pendiente',
        ]);

        return response()->json([
            'message' => 'Solicitud de asistencia registrada correctamente.',
        ], 201);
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

    private function datosViaje($inscripcion): ?array
    {
        if (!$inscripcion) {
            return null;
        }

        $grupo = $inscripcion->grupo;
        $paquete = $inscripcion->paquete ?? $grupo?->paquete;
        $subgrupo = $inscripcion->subgrupo;
        $tc = $subgrupo?->tc;
        $telefonoTc = $this->normalizarTelefonoPeru($tc?->phone);

        return [
            'grupo_nombre' => $grupo?->nombre,
            'grupo_codigo' => $grupo?->codigo,
            'subgrupo_nombre' => $subgrupo?->nombre,
            'paquete_nombre' => $paquete?->nombre,
            'paquete_destino' => $paquete?->destino,
            'fecha_inicio' => $grupo?->fecha_inicio?->format('Y-m-d'),
            'fecha_fin' => $grupo?->fecha_fin?->format('Y-m-d'),
            'coordinador_nombre' => $subgrupo?->nombre_encargado_principal,
            'coordinador_telefono' => $subgrupo?->celular_encargado_principal,
            'tc_nombre' => $tc?->name,
            'tc_telefono_llamar' => $telefonoTc['llamar'],
            'tc_telefono_whatsapp' => $telefonoTc['valido'] ? '51' . $telefonoTc['display'] : null,
            'tc_puede_llamar' => $telefonoTc['valido'],
            'tc_telefono_error' => $this->motivoTelefonoTc($tc, $telefonoTc),
        ];
    }

    /**
     * Celular peruano: 9 dígitos empezando en 9 (acepta prefijo 51).
     * Devuelve display (9 dígitos), llamar (con +51) y si es válido para tel:.
     */
    private function normalizarTelefonoPeru(?string $phone): array
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);

        if ($digits === '') {
            return ['display' => null, 'llamar' => null, 'valido' => false, 'vacio' => true];
        }

        // 519XXXXXXXX → 9XXXXXXXX
        if (str_starts_with($digits, '51') && strlen($digits) === 11) {
            $digits = substr($digits, 2);
        }

        $valido = (bool) preg_match('/^9\d{8}$/', $digits);

        return [
            'display' => $digits,
            'llamar' => $valido ? '+51' . $digits : null,
            'valido' => $valido,
            'vacio' => false,
        ];
    }

    private function motivoTelefonoTc($tc, array $telefonoTc): ?string
    {
        if (!$tc) {
            return 'No hay un TC asignado.';
        }

        if ($telefonoTc['vacio']) {
            return 'El TC no tiene un número de celular registrado.';
        }

        if (!$telefonoTc['valido']) {
            return 'El número del TC no es válido. Debe ser un celular peruano de 9 dígitos que empiece en 9.';
        }

        return null;
    }

    /**
     * Ficha nutricional: solo administradores y doctores.
     */
    private function puedeVerNutricion(): bool
    {
        $user = auth()->user();

        if (!$user instanceof User) {
            return false;
        }

        return $user->is_admin
            || (int) $user->rol === 2
            || (int) $user->rol === 4;
    }

    private function datosNutricion(?NutricionFicha $nutricion): ?array
    {
        if (!$nutricion) {
            return null;
        }

        $data = collect($nutricion->toArray())->only([
            'peso',
            'talla',
            'tiene_alergia_alimentaria',
            'alimento_alergia',
            'reaccion_alergia',
            'evita_alimentos',
            'alimento_evitar',
            'tiene_dieta_especial',
            'especificar_dieta',
            'tiene_preferencia_alimentaria',
            'detalle_preferencia_alimentaria',
        ])->all();

        if (!$this->tieneDatosNutricion($data)) {
            return null;
        }

        return $data;
    }

    private function tieneDatosNutricion(array $data): bool
    {
        foreach ($data as $value) {
            if (is_string($value) && trim($value) !== '') {
                return true;
            }

            if ($value !== null && $value !== '' && !is_string($value)) {
                return true;
            }
        }

        return false;
    }

    private function datosSalud(?SaludFicha $salud): ?array
    {
        if (!$salud) {
            return null;
        }

        $data = collect($salud->toArray())->only([
            'grupo_sanguineo',
            'factor_rh',
            'recibe_tratamientos',
            'condicion_medica',
            'nombre_medicamento',
            'frecuencia',
            'quien_administra',
            'observaciones',
            'detalle_enfermedad',
            'medicamento_enfermedad',
            'frecuencia_enfermedad',
            'quien_administra_enfermedad',
            'observaciones_enfermedad',
            'detalle_alergia',
            'medicamento_control',
            'frecuencia_alergia',
            'quien_administra_alergia',
            'observaciones_alergia',
            'vacunas_checklist',
            'dosis_covid',
            'efectos_covid',
            'tiene_seguro_particular',
            'nombre_seguro',
            'administradora',
            'numero_poliza',
            'telefono_contacto',
            'informacion_adicional',
        ])->all();

        $tipoSangre = null;
        if (!empty($data['grupo_sanguineo']) && !empty($data['factor_rh'])) {
            $tipoSangre = $data['grupo_sanguineo'] . $data['factor_rh'];
        }

        $data['tipo_sangre'] = $tipoSangre;
        $data['seguro_agencia'] = 'Medix Travel';

        if (!$this->tieneDatosSalud($data)) {
            return null;
        }

        return $data;
    }

    private function tieneDatosSalud(array $data): bool
    {
        unset($data['seguro_agencia']);

        foreach ($data as $value) {
            if (is_array($value) && !empty($value)) {
                return true;
            }

            if (is_string($value) && trim($value) !== '') {
                return true;
            }
        }

        return false;
    }
}
