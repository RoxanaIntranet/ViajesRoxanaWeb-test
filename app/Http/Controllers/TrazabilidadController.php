<?php

namespace App\Http\Controllers;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Subgrupo;
use App\Models\Trazabilidad;
use App\Services\WhatsAppService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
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
            'diasItinerario' => $grupo ? $grupo->itinerarioAgrupadoPorDia() : [],
            'fechaHoy' => Carbon::today()->toDateString(),
            'esUnSoloDia' => $grupo?->esViajeDeUnSoloDia() ?? true,
        ]);
    }

    /**
     * Registra trazabilidad por hijo y encola WhatsApp a cada padre inscrito.
     */
    public function enviarMensaje(Request $request, Subgrupo $subgrupo)
    {
        $limite = WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO;
        $usarPlantilla = $this->usarPlantilla($request);
        $validated = $request->validate([
            'descripcion' => ['required', 'string', 'max:'.$limite],
            'usar_plantilla' => ['sometimes', 'boolean'],
            'url_mapa' => [
                Rule::requiredIf(fn () => $subgrupo->gps_activo && WhatsAppService::requiereEnlaceMapa(
                    (string) $request->input('descripcion', ''),
                    $usarPlantilla,
                )),
                'nullable',
                'url',
                'max:500',
            ],
            'latitud' => 'required|numeric|between:-90,90',
            'longitud' => 'required|numeric|between:-180,180',
        ], [
            'descripcion.required' => 'Escribe el mensaje para los padres.',
            'descripcion.max' => "El mensaje no puede superar {$limite} caracteres.",
            'url_mapa.required' => 'Pega el enlace de seguimiento GPS de este subgrupo.',
            'url_mapa.url' => 'El enlace del mapa debe ser una URL válida.',
        ]);

        // Cada subgrupo tiene su propio enlace. No se borra si este aviso no lo usa.
        if ($subgrupo->gps_activo && filled($validated['url_mapa'] ?? null)) {
            $subgrupo->update(['url_mapa' => $validated['url_mapa']]);
        }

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
            $envios = [];
            $padresSinTelefono = 0;

            DB::beginTransaction();

            foreach ($inscripciones->groupBy('usuario_id') as $inscripcionesPadre) {
                $padre = $inscripcionesPadre->first()->user;
                $destinatarios = $this->destinatariosWhatsApp($inscripcionesPadre, $padre);

                if ($destinatarios === []) {
                    $padresSinTelefono++;

                    continue;
                }

                $hijosIds = $inscripcionesPadre
                    ->pluck('hijo_id')
                    ->map(fn ($id) => (int) $id)
                    ->values()
                    ->all();

                $nombresHijos = $inscripcionesPadre
                    ->map(fn ($inscripcion) => trim("{$inscripcion->hijo->nombres}"))
                    ->implode(', ');
                $generosHijos = $inscripcionesPadre
                    ->map(fn ($inscripcion) => $inscripcion->hijo->genero)
                    ->values()
                    ->all();

                foreach ($destinatarios as $destinatario) {
                    $envios[] = [
                        'hijo_id' => $hijosIds[0],
                        'hijos_ids' => $hijosIds,
                        'user_id' => $padre->id,
                        'nombre' => $destinatario['nombre'],
                        'telefono' => $destinatario['telefono'],
                        'tipo' => $destinatario['tipo'] ?? 'padre',
                        'nombresHijos' => $nombresHijos,
                        'generosHijos' => $generosHijos,
                    ];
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

            foreach ($envios as $envio) {
                SendTrazabilidadWhatsAppJob::enqueue(
                    $envio['hijo_id'],
                    $envio['user_id'],
                    $envio['telefono'],
                    $validated['descripcion'],
                    $this->construirMensajeWhatsApp(
                        $envio['nombre'],
                        $envio['nombresHijos'],
                        $validated['descripcion'],
                        $subgrupo,
                        $subgrupo->gps_activo ? (string) (($validated['url_mapa'] ?? '') ?: $subgrupo->url_mapa) : '',
                        $usarPlantilla,
                        $envio['generosHijos'],
                    ),
                    'trazabilidad',
                    $envio['tipo'],
                    $subgrupo->id,
                    $envio['hijos_ids'],
                );
            }

            $destinatarios = count($envios);
            $mensajeResultado = "Se registró el aviso y se está enviando WhatsApp a {$destinatarios} destinatario(s).";
            if ($padresSinTelefono > 0) {
                $mensajeResultado .= " {$padresSinTelefono} padre(s) no tienen teléfono.";
            }

            return redirect()
                ->route('trazabilidad.index')
                ->with('success', $mensajeResultado);
        } catch (\Exception $e) {
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            Log::error('Error al enviar trazabilidad por subgrupo', [
                'subgrupo_id' => $subgrupo->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return back()->withErrors([
                'descripcion' => 'Error al enviar el mensaje: '.$e->getMessage(),
            ])->withInput();
        }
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
     * Padre de la cuenta + un único contacto adicional principal, sin repetir teléfono.
     */
    private function destinatariosWhatsApp(Collection $inscripcionesPadre, $padre): array
    {
        $destinatarios = [];

        if ($padre && filled($padre->phone)) {
            $telefonoPadre = $this->normalizarTelefono($padre->phone);
            $destinatarios[$telefonoPadre] = [
                'nombre' => $padre->name,
                'telefono' => $telefonoPadre,
                'tipo' => 'padre',
            ];
        }

        // Igual que Modo NFC: solo se avisa a un contacto adicional. Se prioriza
        // el marcado como principal y, si no está disponible, el primero habilitado.
        $contactoPrincipal = $inscripcionesPadre
            ->flatMap(fn ($inscripcion) => $inscripcion->hijo?->contactosEmergencia ?? [])
            ->filter(fn ($contacto) => $contacto->recibe_notificaciones && filled($contacto->telefono))
            ->sortBy([
                ['es_principal', 'desc'],
                ['id', 'asc'],
            ])
            ->first();

        if ($contactoPrincipal) {
            $clave = $this->normalizarTelefono($contactoPrincipal->telefono);
            if ($clave !== '' && ! isset($destinatarios[$clave])) {
                $destinatarios[$clave] = [
                    'nombre' => $contactoPrincipal->nombre,
                    'telefono' => $clave,
                    'tipo' => 'emergencia',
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

    /**
     * @param  list<string|null>  $generos
     */
    private function construirMensajeWhatsApp(
        string $nombrePadre,
        string $nombresHijos,
        string $descripcion,
        Subgrupo $subgrupo,
        string $urlMapa,
        bool $usarPlantilla = true,
        array $generos = [],
    ): string {
        return WhatsAppService::armarMensajeSeguimiento(
            $descripcion,
            $nombrePadre,
            $nombresHijos,
            $subgrupo->grupo->nombre,
            $subgrupo->nombre,
            $urlMapa,
            $usarPlantilla,
            $generos,
        );
    }

    /**
     * Un comunicado del itinerario llega con usar_plantilla = false.
     * Si el campo no viene, se mantiene el molde de siempre.
     */
    private function usarPlantilla(Request $request): bool
    {
        if (! $request->exists('usar_plantilla')) {
            return true;
        }

        return $request->boolean('usar_plantilla');
    }
}
