<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Models\Notificacion;
use App\Models\Subgrupo;
use App\Models\Trazabilidad;
use App\Services\WhatsAppService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class TrazabilidadController extends Controller
{
    /** Rol padre en tabla users (ver UserFormModal / users.rol). */
    private const ROL_PADRE = 1;

    /**
     * Subgrupos activos cuyo grupo tiene viaje en curso hoy.
     */
    public function index()
    {
        $subgruposActivos = Subgrupo::with([
            'grupo.paquete:id,nombre,destino',
            'tc:id,name',
        ])
            ->withCount('inscripciones')
            ->where('activo', true)
            ->whereHas('grupo', function ($query) {
                $query->whereDate('fecha_inicio', '<=', Carbon::today())
                    ->whereDate('fecha_fin', '>=', Carbon::today());
            })
            ->orderBy('nombre')
            ->get();

        return Inertia::render('Trazabilidad/Index', [
            'subgruposActivos' => $subgruposActivos,
        ]);
    }

    /**
     * Formulario para redactar y enviar mensaje al subgrupo.
     */
    public function mensaje(Subgrupo $subgrupo)
    {
        $subgrupo->load([
            'grupo.paquete:id,nombre,destino',
            'tc:id,name',
        ]);

        $grupo = $subgrupo->grupo;

        return Inertia::render('Trazabilidad/Mensaje', [
            'subgrupo' => $subgrupo,
            'padres' => $this->padresDelSubgrupo($subgrupo),
            // El select de atajos usa el itinerario del grupo, no textos fijos.
            'diasItinerario' => $this->diasItinerarioDelGrupo($grupo),
            'fechaHoy' => Carbon::today()->toDateString(),
            'esUnSoloDia' => $grupo?->esViajeDeUnSoloDia() ?? true,
        ]);
    }

    /**
     * Registra trazabilidad por hijo y envía WhatsApp a cada padre inscrito.
     */
    public function enviarMensaje(Request $request, Subgrupo $subgrupo)
    {
        $validated = $request->validate([
            'descripcion' => 'required|string|max:500',
            'url_mapa' => 'required|url|max:500',
            'latitud' => 'required|numeric|between:-90,90',
            'longitud' => 'required|numeric|between:-180,180',
        ]);

        // Cada subgrupo tiene su propio enlace de seguimiento; se guarda para el próximo envío.
        $subgrupo->update(['url_mapa' => $validated['url_mapa']]);

        $subgrupo->load(['grupo.paquete']);

        $inscripciones = $subgrupo->inscripciones()
            ->with(['hijo.contactosEmergencia', 'user'])
            ->whereHas('user', fn ($query) => $query->where('rol', self::ROL_PADRE))
            ->get();

        if ($inscripciones->isEmpty()) {
            return back()->withErrors([
                'descripcion' => 'No hay padres inscritos en este subgrupo.',
            ])->withInput();
        }

        $padresSinDestinatario = $inscripciones
            ->groupBy('usuario_id')
            ->filter(fn (Collection $items) => $this->destinatariosWhatsApp($items, $items->first()->user) === [])
            ->count();

        if ($padresSinDestinatario === $inscripciones->groupBy('usuario_id')->count()) {
            return back()->withErrors([
                'descripcion' => 'Nadie del subgrupo tiene teléfono para recibir el mensaje.',
            ])->withInput();
        }

        try {
            DB::beginTransaction();

            $enviados = 0;
            $fallidos = 0;

            foreach ($inscripciones->groupBy('usuario_id') as $inscripcionesPadre) {
                $padre = $inscripcionesPadre->first()->user;
                $destinatarios = $this->destinatariosWhatsApp($inscripcionesPadre, $padre);

                if ($destinatarios === []) {
                    $fallidos++;
                    continue;
                }

                $nombresHijos = $inscripcionesPadre
                    ->map(fn ($inscripcion) => trim("{$inscripcion->hijo->nombres}"))
                    ->implode(', ');

                foreach ($destinatarios as $destinatario) {
                    $mensajeWhatsApp = $this->construirMensajeWhatsApp(
                        $destinatario['nombre'],
                        $nombresHijos,
                        $validated['descripcion'],
                        $subgrupo,
                        $validated['url_mapa']
                    );

                    $whatsappEnviado = WhatsAppService::enviarMensajeTrazabilidad(
                        $destinatario['telefono'],
                        $mensajeWhatsApp
                    );

                    Notificacion::create([
                        'hijo_id' => $inscripcionesPadre->first()->hijo_id,
                        'user_id' => $padre->id,
                        'mensaje' => $validated['descripcion'],
                        'celular' => $destinatario['telefono'],
                        'estado' => $whatsappEnviado ? 'enviado' : 'fallo',
                    ]);

                    $whatsappEnviado ? $enviados++ : $fallidos++;
                }

                foreach ($inscripcionesPadre as $inscripcion) {
                    Trazabilidad::create([
                        'paquete_id' => $subgrupo->grupo->paquete_id,
                        'grupo_id' => $subgrupo->grupo_id,
                        'subgrupo_id' => $subgrupo->id,
                        'hijo_id' => $inscripcion->hijo_id,
                        'descripcion' => $validated['descripcion'],
                        'latitud' => $validated['latitud'],
                        'longitud' => $validated['longitud'],
                    ]);
                }
            }

            DB::commit();

            $mensajeResultado = "Mensaje enviado a {$enviados} destinatario(s).";
            if ($fallidos > 0) {
                $mensajeResultado .= " {$fallidos} destinatario(s) no recibieron el mensaje (sin teléfono o error de envío).";
            }

            return redirect()
                ->route('trazabilidad.index')
                ->with('success', $mensajeResultado);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Error al enviar trazabilidad por subgrupo', [
                'subgrupo_id' => $subgrupo->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return back()->withErrors([
                'descripcion' => 'Error al enviar el mensaje: ' . $e->getMessage(),
            ])->withInput();
        }
    }

    /**
     * Un bloque por día del viaje, con los mensajes de itinerario de ese grupo.
     * Se consulta aparte para no serializar itinerarios dentro de subgrupo.grupo.
     */
    private function diasItinerarioDelGrupo(?Grupo $grupo): array
    {
        if (! $grupo) {
            return [];
        }

        $itemsPorFecha = GrupoItinerario::query()
            ->where('grupo_id', $grupo->id)
            ->orderBy('fecha')
            ->orderBy('hora')
            ->orderBy('id')
            ->get()
            ->groupBy(fn (GrupoItinerario $item) => $item->fecha->toDateString());

        return $grupo->diasDelViaje()->values()->map(function ($dia, $indice) use ($itemsPorFecha) {
            $fecha = $dia->toDateString();

            return [
                'fecha' => $fecha,
                'numero' => $indice + 1,
                'etiqueta' => ucfirst($dia->copy()->locale('es')->isoFormat('dddd D [de] MMMM')),
                'items' => $itemsPorFecha
                    ->get($fecha, collect())
                    ->map(fn (GrupoItinerario $item) => $item->toListado())
                    ->values()
                    ->all(),
            ];
        })->all();
    }

    /**
     * Padres (rol=1) con hijos inscritos en el subgrupo.
     */
    private function padresDelSubgrupo(Subgrupo $subgrupo): array
    {
        return $subgrupo->inscripciones()
            ->with(['hijo:id,nombres', 'hijo.contactosEmergencia', 'user:id,name,phone,rol'])
            ->whereHas('user', fn ($query) => $query->where('rol', self::ROL_PADRE))
            ->get()
            ->groupBy('usuario_id')
            ->map(function (Collection $inscripciones) {
                $padre = $inscripciones->first()->user;
                $destinatarios = $this->destinatariosWhatsApp($inscripciones, $padre);

                return [
                    'id' => $padre->id,
                    'name' => $padre->name,
                    'phone' => $padre->phone,
                    'hijos' => $inscripciones->map(
                        fn ($inscripcion) => trim("{$inscripcion->hijo->nombres}")
                    )->values(),
                    'contactos_extra' => collect($destinatarios)
                        ->reject(fn ($destinatario) => $this->normalizarTelefono($destinatario['telefono']) === $this->normalizarTelefono((string) ($padre->phone ?? '')))
                        ->values()
                        ->all(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Padre de la cuenta + contactos del hijo con notificaciones activas, sin repetir teléfono.
     */
    private function destinatariosWhatsApp(Collection $inscripcionesPadre, $padre): array
    {
        $destinatarios = [];

        if ($padre && filled($padre->phone)) {
            $telefonoPadre = $this->normalizarTelefono($padre->phone);
            $destinatarios[$telefonoPadre] = [
                'nombre' => $padre->name,
                'telefono' => $telefonoPadre,
            ];
        }

        foreach ($inscripcionesPadre as $inscripcion) {
            foreach ($inscripcion->hijo?->contactosEmergencia ?? [] as $contacto) {
                if (!$contacto->recibe_notificaciones || blank($contacto->telefono)) {
                    continue;
                }

                $clave = $this->normalizarTelefono($contacto->telefono);
                if ($clave === '' || isset($destinatarios[$clave])) {
                    continue;
                }

                $destinatarios[$clave] = [
                    'nombre' => $contacto->nombre,
                    'telefono' => $clave,
                ];
            }
        }

        return array_values($destinatarios);
    }

    private function normalizarTelefono(string $telefono): string
    {
        // E.164: 987654321 y 51987654321 son el mismo número y no deben duplicar el WhatsApp.
        return WhatsAppService::formatPhoneE164($telefono);
    }

    private function construirMensajeWhatsApp(
        string $nombrePadre,
        string $nombresHijos,
        string $descripcion,
        Subgrupo $subgrupo,
        string $urlMapa
    ): string {
        $hora = now('America/Lima')->format('h:i a');

        $mensaje = "Hola, *{$nombrePadre}* 👋\n\n";

        $mensaje .= "*{$nombresHijos}* {$descripcion}\n\n";

        $mensaje .= "📍 Puedes seguir el recorrido del grupo en tiempo real desde aquí:\n\n";
        $mensaje .= "👉 *SEGUIR EL RECORRIDO*\n";
        $mensaje .= "{$urlMapa}\n\n";

        $mensaje .= "👥 Grupo: {$subgrupo->grupo->nombre}\n";
        $mensaje .= "🕐 Última actualización: {$hora}\n\n";

        $mensaje .= "🛡️ *Sistema de Seguridad y Seguimiento*\n";
        $mensaje .= "Viajes Roxana";

        return $mensaje;
    }
}
