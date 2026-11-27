<?php

namespace App\Http\Controllers;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Notificacion;
use App\Models\NutricionFicha;
use App\Models\PresenciaViaje;
use App\Models\PulseraNfc;
use App\Models\SaludFicha;
use App\Models\User;
use App\Services\ImageStorageService;
use App\Services\NfcAutomaticModeService;
use App\Services\WhatsAppService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Throwable;

class FichaPublicaNfcController extends Controller
{
    public function __construct(
        private ImageStorageService $imageStorage,
        private NfcAutomaticModeService $automaticMode,
    ) {}

    /**
     * Ficha pública al escanear la Fichas NFC.
     * Visitante anónimo: datos básicos de identificación y contacto.
     * Usuario autenticado: además, información médica de emergencia.
     */
    public function show(string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (! $pulsera) {
            abort(404);
        }

        if ($this->esPulseraMaleta($pulsera)) {
            return redirect()->route('ficha-publica.maleta', ['token' => strtoupper($token)]);
        }

        return $this->showAlumno($pulsera, $token);
    }

    public function showMaleta(string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (! $pulsera) {
            abort(404);
        }

        if (! $this->esPulseraMaleta($pulsera)) {
            return redirect()->route('ficha-publica.show', ['token' => strtoupper($token)]);
        }

        return $this->showEquipaje($pulsera, $token);
    }

    private function showAlumno(PulseraNfc $pulsera, string $token)
    {
        if (! $this->puedeMostrarFicha($pulsera)) {
            return Inertia::render('FichaPublicaNfc/ShowAlumno', [
                'disponible' => false,
                'autenticado' => Auth::check(),
                'puede_ver_nutricion' => $this->puedeVerNutricion(),
                'puede_enviar_whatsapp' => $this->puedeEnviarWhatsAppFamilia(),
                'motivo' => $this->motivoNoDisponible($pulsera),
                'automatic_mode_result' => null,
            ]);
        }

        $automaticResult = $this->automaticMode->handle($pulsera, Auth::user());

        // Solo cargamos la ficha de salud si hay sesión: evita filtrar datos médicos al público.
        $autenticado = Auth::check();
        $puedeVerNutricion = $this->puedeVerNutricion();
        $puedeEnviarWhatsApp = $this->puedeEnviarWhatsAppFamilia();

        if (! $pulsera->hijo_id && $pulsera->participante_id) {
            return $this->showParticipantePendiente($pulsera, $token, $autenticado, $automaticResult);
        }

        $relaciones = $this->relacionesViaje();
        $relaciones[] = 'contactosEmergencia';

        if ($puedeEnviarWhatsApp) {
            $relaciones[] = 'user:id,name,phone';
        }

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
                'user_id',
                'nombres',
                'fecha_nacimiento',
                'nums_emergencia',
                'pasatiempos',
                'deportes',
                'plato_favorito',
                'color_favorito',
            ]);

        $inscripcion = $hijo->inscripciones->first();
        $telefonosEmergencia = $hijo->telefonosEmergencia();
        $telefonoEmergenciaPrincipal = $telefonosEmergencia[0] ?? null;

        return Inertia::render('FichaPublicaNfc/ShowAlumno', [
            'disponible' => true,
            'autenticado' => $autenticado,
            'puede_ver_nutricion' => $puedeVerNutricion,
            'puede_enviar_whatsapp' => $puedeEnviarWhatsApp,
            'automatic_mode_result' => $automaticResult,
            'token' => strtoupper($token),
            'ficha' => [
                'nombre_completo' => $hijo->nombres,
                'fecha_nacimiento' => $hijo->fecha_nacimiento?->format('Y-m-d'),
                'telefonos_emergencia' => $telefonosEmergencia,
                'pasatiempos' => $hijo->pasatiempos,
                'deportes' => $hijo->deportes,
                'plato_favorito' => $hijo->plato_favorito,
                'color_favorito' => $hijo->color_favorito,
                'viaje' => $this->datosViaje($inscripcion),
                // Destinos WhatsApp solo para TC/admin: el visitante no necesita el número del padre.
                'whatsapp' => $puedeEnviarWhatsApp ? [
                    'padre' => [
                        'disponible' => filled($hijo->user?->phone),
                        'nombre' => $hijo->user?->name,
                        'telefono_display' => $hijo->user?->phone,
                    ],
                    'emergencia' => [
                        'disponible' => filled($telefonoEmergenciaPrincipal),
                        'telefono_display' => $telefonoEmergenciaPrincipal,
                    ],
                ] : null,
                // Itinerario + mapa solo en el modal de TC/admin; el visitante no los ve.
                'itinerario' => $puedeEnviarWhatsApp ? $this->datosItinerarioWhatsApp($inscripcion) : null,
                // null para anónimos: el frontend no muestra MedicalCard
                'salud' => $autenticado ? $this->datosSalud($hijo->saludFicha) : null,
                // Solo admin y doctores: el frontend no muestra NutritionCard
                'nutricion' => $puedeVerNutricion ? $this->datosNutricion($hijo->nutricionFicha) : null,
            ],
        ]);
    }

    /**
     * Antes de la vinculación solo se expone identificación y operación.
     * No existen aún apoderado, contactos ni fichas clínicas asociadas.
     */
    private function showParticipantePendiente(PulseraNfc $pulsera, string $token, bool $autenticado, ?array $automaticResult = null)
    {
        $participante = $pulsera->participante()
            ->with([
                'grupo.paquete',
                'paquete',
                'subgrupo.tc:id,name,phone',
            ])
            ->firstOrFail();

        return Inertia::render('FichaPublicaNfc/ShowAlumno', [
            'disponible' => true,
            'autenticado' => $autenticado,
            'puede_ver_nutricion' => false,
            'puede_enviar_whatsapp' => false,
            'automatic_mode_result' => $automaticResult,
            'vinculacion_pendiente' => true,
            'token' => strtoupper($token),
            'ficha' => [
                'nombre_completo' => $participante->nombres,
                'fecha_nacimiento' => $participante->fecha_nacimiento?->format('Y-m-d'),
                'telefonos_emergencia' => [],
                'pasatiempos' => null,
                'deportes' => null,
                'plato_favorito' => null,
                'color_favorito' => null,
                'viaje' => $this->datosViaje($participante),
                'whatsapp' => null,
                'salud' => null,
                'nutricion' => null,
            ],
        ]);
    }

    private function showEquipaje(PulseraNfc $pulsera, string $token)
    {
        if (! $this->puedeMostrarFicha($pulsera)) {
            return Inertia::render('FichaPublicaNfc/ShowEquipaje', [
                'disponible' => false,
                'puede_enviar_whatsapp' => false,
                'token' => strtoupper($token),
                'motivo' => $this->motivoNoDisponible($pulsera),
                'ficha' => null,
            ]);
        }

        $ficha = $this->datosFichaEquipaje($pulsera);

        if (! $ficha) {
            return Inertia::render('FichaPublicaNfc/ShowEquipaje', [
                'disponible' => false,
                'puede_enviar_whatsapp' => false,
                'token' => strtoupper($token),
                'motivo' => $this->motivoFichaEquipajeNoDisponible($pulsera),
                'ficha' => null,
            ]);
        }

        return Inertia::render('FichaPublicaNfc/ShowEquipaje', [
            'disponible' => true,
            'automatic_mode_result' => $this->automaticMode->handle($pulsera, Auth::user()),
            'puede_enviar_whatsapp' => $this->puedeEnviarWhatsAppFamilia() && ! ($ficha['vinculacion_pendiente'] ?? false),
            'token' => strtoupper($token),
            'ficha' => $ficha,
        ]);
    }

    /**
     * PDF de la ficha pública de maleta (acceso anónimo vía token NFC).
     */
    public function exportEquipajePdf(string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (! $pulsera || ! $this->esPulseraMaleta($pulsera)) {
            abort(404);
        }

        if (! $this->puedeMostrarFicha($pulsera)) {
            abort(404, $this->motivoNoDisponible($pulsera));
        }

        $ficha = $this->datosFichaEquipaje($pulsera);

        if (! $ficha) {
            abort(404, $this->motivoFichaEquipajeNoDisponible($pulsera));
        }

        $etiqueta = data_get($ficha, 'equipaje.num_etiqueta')
            ?: data_get($ficha, 'participante.nombre_completo')
            ?: $token;
        $filename = 'maleta_'.preg_replace('/[^A-Za-z0-9_-]+/', '_', (string) $etiqueta).'_'.now()->format('Y-m-d').'.pdf';
        $imagenesRegistradas = data_get($ficha, 'equipaje.imagenes', []);
        $soportaImagenes = extension_loaded('gd');

        $pdf = Pdf::loadView('equipaje.ficha-publica-pdf', [
            'ficha' => $ficha,
            'fecha_generacion' => now()->locale('es')->isoFormat('D [de] MMMM [de] YYYY, HH:mm'),
            // DomPDF requiere GD para incrustar fotos; sin la extensión el PDF sigue generándose.
            'imagenes_pdf' => $soportaImagenes ? $this->imagenesParaPdf($imagenesRegistradas) : [],
            'logo_src' => $soportaImagenes ? $this->imagenPublicaParaPdf('imgs/logo-viajesroxana.png') : null,
            'tiene_imagenes_registradas' => count($imagenesRegistradas) > 0,
            'soporta_imagenes' => $soportaImagenes,
        ]);

        $pdf->setPaper('A4', 'portrait');

        return $pdf->stream($filename);
    }

    public function solicitarAsistencia(Request $request, string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (! $pulsera) {
            return response()->json(['message' => 'Pulsera no encontrada.'], 404);
        }

        if (! $this->puedeMostrarFicha($pulsera)) {
            return response()->json(['message' => $this->motivoNoDisponible($pulsera)], 422);
        }

        if ($this->esPulseraMaleta($pulsera)) {
            return response()->json([
                'message' => 'La solicitud de asistencia solo está disponible para pulseras de alumno.',
            ], 422);
        }

        $validated = $request->validate([
            'descripcion' => ['nullable', 'string', 'max:500'],
        ]);

        $hijo = $pulsera->hijo()->with(['user', 'contactosEmergencia'])->first();

        if (! $hijo) {
            return response()->json([
                'message' => 'El estudiante aún no fue vinculado. Contacta directamente al coordinador.',
            ], 422);
        }

        $descripcion = trim($validated['descripcion'] ?? '');
        $mensaje = $descripcion !== ''
            ? "Solicitud de asistencia por NFC: - {$hijo->nombres}: {$descripcion}"
            : "Solicitud de asistencia por NFC: - {$hijo->nombres} reporta una emergencia o incidente.";

        $telefonosEmergencia = $hijo->telefonosEmergencia();
        $celular = $hijo->user?->phone ?? ($telefonosEmergencia[0] ?? 'N/D');

        try {
            Notificacion::create([
                'hijo_id' => $hijo->id,
                'user_id' => $hijo->user_id,
                'mensaje' => $mensaje,
                'celular' => $celular,
                'estado' => 'pendiente',
            ]);
        } catch (Throwable $e) {
            Log::error('Error al registrar asistencia NFC', [
                'hijo_id' => $hijo->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'No se pudo registrar la solicitud. Intenta de nuevo.',
            ], 500);
        }

        return response()->json([
            'message' => 'Solicitud de asistencia registrada correctamente.',
        ], 201);
    }

    public function enviarMensajeWhatsApp(Request $request, string $token)
    {
        $pulsera = PulseraNfc::query()
            ->where('token', strtoupper($token))
            ->first();

        if (! $pulsera) {
            return response()->json(['message' => 'Pulsera no encontrada.'], 404);
        }

        if (! $this->puedeMostrarFicha($pulsera)) {
            return response()->json(['message' => $this->motivoNoDisponible($pulsera)], 422);
        }

        if (! $this->puedeEnviarWhatsAppFamilia()) {
            return response()->json([
                'message' => 'Solo un TC, un doctor o un administrador puede enviar este mensaje.',
            ], 403);
        }

        $limite = WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO;
        $usarPlantilla = $request->exists('usar_plantilla')
            ? $request->boolean('usar_plantilla')
            : true;
        $validated = $request->validate([
            'mensaje' => ['required', 'string', 'max:'.$limite],
            'usar_plantilla' => ['sometimes', 'boolean'],
            'url_mapa' => [
                Rule::requiredIf(fn () => WhatsAppService::requiereEnlaceMapa(
                    (string) $request->input('mensaje', ''),
                    $usarPlantilla,
                )),
                'nullable',
                'url',
                'max:500',
            ],
        ], [
            'mensaje.required' => 'Escribe un mensaje para enviar.',
            'mensaje.max' => "El mensaje no puede superar {$limite} caracteres.",
            'url_mapa.required' => 'Pega el enlace de seguimiento GPS de este subgrupo.',
            'url_mapa.url' => 'El enlace del mapa debe ser una URL válida.',
        ]);

        $hijo = $this->hijoParaAvisoWhatsApp($pulsera);

        if (! $hijo) {
            return response()->json([
                'message' => 'El estudiante aún no fue vinculado y no tiene apoderado disponible.',
            ], 422);
        }

        $mensaje = trim((string) $validated['mensaje']);
        if ($mensaje === '') {
            return response()->json(['message' => 'El mensaje es obligatorio.'], 422);
        }

        $inscripcion = $hijo->inscripciones->first();
        $subgrupo = $inscripcion?->subgrupo;
        $urlMapa = $this->esPulseraMaleta($pulsera)
            ? (string) ($inscripcion?->grupo?->url_mapa_equipaje ?? '')
            : ($subgrupo?->gps_activo === false
                ? ''
                : trim((string) (($validated['url_mapa'] ?? '') ?: ($subgrupo?->url_mapa ?? ''))));
        $grupoNombre = $inscripcion?->grupo?->nombre ?? 'Viaje';

        // Se guarda para el próximo aviso. Un texto sin {mapa} no borra el enlace ya pegado.
        if (! $this->esPulseraMaleta($pulsera) && $subgrupo?->gps_activo && $urlMapa !== '') {
            $subgrupo->update(['url_mapa' => $urlMapa]);
        }

        $telefonosEmergencia = $hijo->telefonosEmergencia();
        $telefonoEmergenciaPrincipal = $telefonosEmergencia[0] ?? null;

        $destinatarios = [];

        // Siempre intenta enviar al padre y al número de emergencia principal (si existen).
        if (filled($hijo->user?->phone)) {
            $telefono = WhatsAppService::formatPhoneE164((string) $hijo->user->phone);
            if ($telefono !== '') {
                $destinatarios[$telefono] = [
                    'telefono' => $telefono,
                    'nombre' => $hijo->user->name ?: 'apoderado',
                    'tipo' => 'padre',
                ];
            }
        }

        if (filled($telefonoEmergenciaPrincipal)) {
            $telefono = WhatsAppService::formatPhoneE164((string) $telefonoEmergenciaPrincipal);
            if ($telefono !== '') {
                $nombreEmergencia = $hijo->contactosEmergencia
                    ->first(function ($contacto) use ($telefono) {
                        return WhatsAppService::formatPhoneE164((string) $contacto->telefono) === $telefono;
                    })
                    ?->nombre;

                $destinatarios[$telefono] = [
                    'telefono' => $telefono,
                    'nombre' => filled($nombreEmergencia) ? $nombreEmergencia : 'familiar',
                    'tipo' => 'emergencia',
                ];
            }
        }

        if ($destinatarios === []) {
            return response()->json([
                'message' => 'No hay teléfonos disponibles para enviar el mensaje.',
            ], 422);
        }

        $encolados = 0;
        $nombreHijo = trim((string) $hijo->nombres);

        try {
            foreach (array_values($destinatarios) as $destinatario) {
                $mensajeWhatsApp = WhatsAppService::armarMensajeSeguimiento(
                    $mensaje,
                    $destinatario['nombre'],
                    $nombreHijo,
                    $grupoNombre,
                    (string) ($subgrupo?->nombre ?? ''),
                    $urlMapa,
                    $usarPlantilla,
                    [$hijo->genero],
                );

                // No espera a json.pe: el TC sigue escaneando y queue:work entrega el aviso.
                SendTrazabilidadWhatsAppJob::enqueue(
                    $hijo->id,
                    (int) $hijo->user_id,
                    $destinatario['telefono'],
                    $mensaje,
                    $mensajeWhatsApp,
                    'ficha-publica-nfc',
                    $destinatario['tipo'],
                    $subgrupo?->id,
                    [$hijo->id],
                );

                $encolados++;
            }
        } catch (Throwable $e) {
            Log::error('Error al encolar WhatsApp desde ficha pública NFC', [
                'hijo_id' => $hijo->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'No se pudo dejar el mensaje en cola. Intenta de nuevo.',
            ], 500);
        }

        // El parte sale con el alumno delante. La etiqueta de maleta no prueba que él asistió.
        if (! $this->esPulseraMaleta($pulsera)) {
            PresenciaViaje::marcarAsistioPorEscaneo($hijo->id, Auth::id());
        }

        return response()->json([
            'message' => "Se ha enviado WhatsApp a {$encolados} destinatario(s).",
        ]);
    }

    private function puedeMostrarFicha(PulseraNfc $pulsera): bool
    {
        return $pulsera->tieneDestinoAsignado()
            && (int) $pulsera->estado === PulseraNfc::ESTADO_ASIGNADA;
    }

    private function motivoNoDisponible(PulseraNfc $pulsera): string
    {
        if ($this->esPulseraMaleta($pulsera)
            && ! $pulsera->equipaje_id
            && ! $pulsera->hijo_id
            && ! $pulsera->participante_id) {
            return 'Esta pulsera aún no está asignada a un alumno ni a una maleta.';
        }

        if (! $this->esPulseraMaleta($pulsera)
            && ! $pulsera->hijo_id
            && ! $pulsera->participante_id) {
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
        if (! is_array($numeros)) {
            return [];
        }

        return array_values(array_filter($numeros, fn ($numero) => filled($numero)));
    }

    /**
     * En ficha pública evitamos exponer el teléfono completo del padre.
     */
    private function maskTelefono(?string $telefono): ?string
    {
        if (! $telefono) {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $telefono);

        if ($digits === '') {
            return null;
        }

        $last4 = substr($digits, -4);

        return '****'.$last4;
    }

    private function relacionesViaje(): array
    {
        return [
            'inscripciones' => fn ($query) => $query
                ->latest()
                ->limit(1)
                // tc = Tour Coordinador del subgrupo (User.phone para la llamada de emergencia)
                ->with(['grupo.paquete', 'subgrupo.tc', 'paquete']),
        ];
    }

    private function datosViaje($inscripcion): ?array
    {
        if (! $inscripcion) {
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
            'codigo_vuelo' => $grupo?->codigo_vuelo,
            'aerolinea' => $grupo?->aerolinea,
            'subgrupo_nombre' => $subgrupo?->nombre,
            'paquete_nombre' => $paquete?->nombre,
            'paquete_destino' => $paquete?->destino,
            'fecha_inicio' => $grupo?->fecha_inicio?->format('Y-m-d'),
            'fecha_fin' => $grupo?->fecha_fin?->format('Y-m-d'),
            'coordinador_nombre' => $subgrupo?->nombre_encargado_principal,
            'coordinador_telefono' => $subgrupo?->celular_encargado_principal,
            'tc_nombre' => $tc?->name,
            'tc_telefono_llamar' => $telefonoTc['llamar'],
            'tc_telefono_whatsapp' => $telefonoTc['valido'] ? '51'.$telefonoTc['display'] : null,
            'tc_puede_llamar' => $telefonoTc['valido'],
            'tc_telefono_error' => $this->motivoTelefonoTc($tc, $telefonoTc),
        ];
    }

    /**
     * Mensajes del itinerario del grupo + enlace de mapa del subgrupo, para el modal de WhatsApp.
     */
    private function datosItinerarioWhatsApp($inscripcion, bool $equipaje = false): array
    {
        $grupo = $inscripcion?->grupo;

        return [
            'dias' => $grupo ? $grupo->itinerarioAgrupadoPorDia() : [],
            'fecha_hoy' => Carbon::today()->toDateString(),
            'es_un_solo_dia' => $grupo?->esViajeDeUnSoloDia() ?? true,
            'url_mapa' => $equipaje
                ? ($inscripcion?->grupo?->url_mapa_equipaje ?? '')
                : (($inscripcion?->subgrupo?->gps_activo ?? true) ? ($inscripcion?->subgrupo?->url_mapa ?? '') : ''),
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
            'llamar' => $valido ? '+51'.$digits : null,
            'valido' => $valido,
            'vacio' => false,
        ];
    }

    private function motivoTelefonoTc($tc, array $telefonoTc): ?string
    {
        if (! $tc) {
            return 'No hay un TC asignado.';
        }

        if ($telefonoTc['vacio']) {
            return 'El TC no tiene un número de celular registrado.';
        }

        if (! $telefonoTc['valido']) {
            return 'El número del TC no es válido. Debe ser un celular peruano de 9 dígitos que empiece en 9.';
        }

        return null;
    }

    /**
     * WhatsApp a familia desde la ficha: admin, TC o doctor autenticados.
     * El padre y el visitante no ven el botón ni pueden encolar el aviso.
     */
    private function puedeEnviarWhatsAppFamilia(): bool
    {
        $user = Auth::user();

        if (! $user instanceof User) {
            return false;
        }

        return $user->isAdmin() || $user->isTc() || (int) $user->rol === User::ROL_DOCTOR;
    }

    /**
     * Ficha nutricional: solo administradores y doctores.
     */
    private function puedeVerNutricion(): bool
    {
        $user = Auth::user();

        if (! $user instanceof User) {
            return false;
        }

        return $user->is_admin
            || (int) $user->rol === 2
            || (int) $user->rol === 4;
    }

    private function datosNutricion(?NutricionFicha $nutricion): ?array
    {
        if (! $nutricion) {
            return null;
        }

        $data = collect($nutricion->toArray())->only([
            'peso',
            'talla',
            'tiene_alergia_alimentaria',
            'alimento_alergia',
            'reaccion_alergia',
            'indicaciones_reaccion',
            'alimentacion_medica',
            'indicaciones_alimentarias',
            'evita_alimentos',
            'alimento_evitar',
            'tiene_dieta_especial',
            'especificar_dieta',
            'tiene_preferencia_alimentaria',
            'detalle_preferencia_alimentaria',
            'restriccion_cultural',
            'necesidades_comidas',
        ])->all();

        if (! $this->tieneDatosNutricion($data)) {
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

            if ($value !== null && $value !== '' && ! is_string($value)) {
                return true;
            }
        }

        return false;
    }

    private function datosSalud(?SaludFicha $salud): ?array
    {
        if (! $salud) {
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
            'vacunas_al_dia',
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
        if (! empty($data['grupo_sanguineo']) && ! empty($data['factor_rh'])) {
            $tipoSangre = $data['grupo_sanguineo'].$data['factor_rh'];
        }

        $data['tipo_sangre'] = $tipoSangre;
        $data['seguro_agencia'] = 'Medix Travel';

        if (! $this->tieneDatosSalud($data)) {
            return null;
        }

        return $data;
    }

    private function tieneDatosSalud(array $data): bool
    {
        unset($data['seguro_agencia']);

        foreach ($data as $value) {
            if (is_array($value) && ! empty($value)) {
                return true;
            }

            if (is_string($value) && trim($value) !== '') {
                return true;
            }
        }

        return false;
    }

    private function esPulseraMaleta(PulseraNfc $pulsera): bool
    {
        return (int) $pulsera->tipo === PulseraNfc::TIPO_MALETA;
    }

    private function datosFichaEquipaje(PulseraNfc $pulsera): ?array
    {
        $equipaje = $pulsera->equipaje_id
            ? $pulsera->equipaje()->first([
                'id',
                'hijo_id',
                'tip_maleta',
                'peso_kg',
                'num_etiqueta',
                'color',
                'marca',
                'caracteristicas',
                'images',
                'images1',
                'images2',
                'lugar_regis',
                'created_at',
                'updated_at',
            ])
            : null;

        $puedeEnviarWhatsApp = $this->puedeEnviarWhatsAppFamilia();
        $hijo = $this->hijoDePulseraMaleta($pulsera, $equipaje, $puedeEnviarWhatsApp);

        if ($hijo) {
            $inscripcion = $hijo->inscripciones->first();
            $telefonosEmergencia = $hijo->telefonosEmergencia();
            $telefonoEmergenciaPrincipal = $telefonosEmergencia[0] ?? null;

            return [
                'equipaje' => $this->payloadEquipaje($equipaje),
                'ficha_pendiente' => $equipaje === null,
                'hay_maletas_registradas' => $equipaje === null && $hijo->equipajes()->exists(),
                'vinculacion_pendiente' => false,
                'participante' => [
                    'nombre_completo' => $hijo->nombres,
                    'telefonos_emergencia' => $telefonosEmergencia,
                ],
                'viaje' => $this->datosViaje($inscripcion),
                // Destinos e itinerario solo para TC/admin, igual que la ficha del alumno.
                'whatsapp' => $puedeEnviarWhatsApp ? [
                    'padre' => [
                        'disponible' => filled($hijo->user?->phone),
                        'nombre' => $hijo->user?->name,
                        'telefono_display' => $hijo->user?->phone,
                    ],
                    'emergencia' => [
                        'disponible' => filled($telefonoEmergenciaPrincipal),
                        'telefono_display' => $telefonoEmergenciaPrincipal,
                    ],
                ] : null,
                'itinerario' => $puedeEnviarWhatsApp ? $this->datosItinerarioWhatsApp($inscripcion, true) : null,
            ];
        }

        if (! $pulsera->participante_id) {
            return null;
        }

        $participante = $pulsera->participante()
            ->with([
                'grupo.paquete',
                'paquete',
                'subgrupo.tc:id,name,phone',
            ])
            ->first();

        if (! $participante) {
            return null;
        }

        return [
            'equipaje' => $this->payloadEquipaje(null),
            'ficha_pendiente' => true,
            'hay_maletas_registradas' => false,
            'vinculacion_pendiente' => true,
            'participante' => [
                'nombre_completo' => $participante->nombres,
                'telefonos_emergencia' => [],
            ],
            'viaje' => $this->datosViaje($participante),
            'whatsapp' => null,
            'itinerario' => null,
        ];
    }

    /**
     * Alumno dueño de la pulsera (de alumno o de maleta) con apoderado y viaje, para el aviso WhatsApp.
     */
    private function hijoParaAvisoWhatsApp(PulseraNfc $pulsera)
    {
        $relaciones = [
            'user:id,name,phone',
            'contactosEmergencia',
            'inscripciones' => fn ($query) => $query
                ->latest()
                ->limit(1)
                ->with(['grupo:id,nombre,url_mapa_equipaje', 'subgrupo:id,grupo_id,nombre,url_mapa,gps_activo']),
        ];
        // genero decide si el aviso dice hija, hijo o hijo(a).
        $columnas = ['id', 'user_id', 'nombres', 'genero', 'nums_emergencia'];

        if ($this->esPulseraMaleta($pulsera)) {
            if ($pulsera->hijo_id) {
                return $pulsera->hijo()->with($relaciones)->first($columnas);
            }

            $equipaje = $pulsera->equipaje_id
                ? $pulsera->equipaje()->first(['id', 'hijo_id'])
                : null;

            if (! $equipaje?->hijo_id) {
                return null;
            }

            return $equipaje->hijo()->with($relaciones)->first($columnas);
        }

        return $pulsera->hijo()->with($relaciones)->first($columnas);
    }

    private function hijoDePulseraMaleta(PulseraNfc $pulsera, mixed $equipaje, bool $conApoderado = false)
    {
        $relaciones = array_merge($this->relacionesViaje(), ['contactosEmergencia']);
        $columnas = ['id', 'nombres', 'nums_emergencia'];

        if ($conApoderado) {
            $relaciones[] = 'user:id,name,phone';
            $columnas[] = 'user_id';
        }

        if ($pulsera->hijo_id) {
            return $pulsera->hijo()->with($relaciones)->first($columnas);
        }

        if (! $equipaje) {
            return null;
        }

        return $equipaje->hijo()->with($relaciones)->first($columnas);
    }

    private function payloadEquipaje(mixed $equipaje): array
    {
        if (! $equipaje) {
            return [
                'id' => null,
                'tipo_maleta' => null,
                'num_etiqueta' => null,
                'color' => null,
                'marca' => null,
                'caracteristicas' => null,
                'lugar_registro' => null,
                'imagenes' => [],
                'imagenes_urls' => [],
                'creado_en' => null,
                'actualizado_en' => null,
            ];
        }

        return [
            'id' => $equipaje->id,
            'tipo_maleta' => $equipaje->etiquetaTipo(),
            'num_etiqueta' => $equipaje->num_etiqueta,
            'color' => $equipaje->color,
            'marca' => $equipaje->marca,
            'caracteristicas' => $equipaje->caracteristicas,
            'lugar_registro' => $equipaje->lugar_regis,
            'imagenes' => array_values($equipaje->imagenes),
            'imagenes_urls' => array_values($equipaje->imagenes_urls),
            'creado_en' => $equipaje->created_at?->format('Y-m-d H:i:s'),
            'actualizado_en' => $equipaje->updated_at?->format('Y-m-d H:i:s'),
        ];
    }

    private function motivoFichaEquipajeNoDisponible(PulseraNfc $pulsera): string
    {
        if ($pulsera->hijo_id || $pulsera->participante_id || $pulsera->equipaje_id) {
            return 'No se encontró el participante asociado a esta maleta.';
        }

        return 'Esta pulsera aún no está asignada a un alumno ni a una maleta.';
    }

    /**
     * Prepara imágenes en base64 para DomPDF (requiere extensión GD en PHP).
     *
     * @param  array<int, string>  $paths
     * @return array<int, array{label: string, src: string}>
     */
    private function imagenesParaPdf(array $paths): array
    {
        $labels = ['Vista principal', 'Vista lateral', 'Cierres / candado'];
        $imagenes = [];

        foreach (array_values($paths) as $index => $path) {
            $src = $this->imagenPublicaParaPdf($path);

            if ($src === null) {
                continue;
            }

            $imagenes[] = [
                'label' => $labels[$index] ?? 'Imagen '.($index + 1),
                'src' => $src,
            ];
        }

        return $imagenes;
    }

    private function imagenPublicaParaPdf(string $path): ?string
    {
        return $this->imageStorage->toPdfDataUri($path);
    }
}
