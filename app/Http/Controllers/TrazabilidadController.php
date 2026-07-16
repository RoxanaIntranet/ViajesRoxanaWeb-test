<?php

namespace App\Http\Controllers;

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

        return Inertia::render('Trazabilidad/Mensaje', [
            'subgrupo' => $subgrupo,
            'padres' => $this->padresDelSubgrupo($subgrupo),
        ]);
    }

    /**
     * Registra trazabilidad por hijo y envía WhatsApp a cada padre inscrito.
     */
    public function enviarMensaje(Request $request, Subgrupo $subgrupo)
    {
        $validated = $request->validate([
            'descripcion' => 'required|string|max:500',
            'latitud' => 'required|numeric|between:-90,90',
            'longitud' => 'required|numeric|between:-180,180',
        ]);

        $subgrupo->load(['grupo.paquete']);

        $inscripciones = $subgrupo->inscripciones()
            ->with(['hijo', 'user'])
            ->whereHas('user', fn ($query) => $query->where('rol', self::ROL_PADRE))
            ->get();

        if ($inscripciones->isEmpty()) {
            return back()->withErrors([
                'descripcion' => 'No hay padres inscritos en este subgrupo.',
            ])->withInput();
        }

        $padresSinTelefono = $inscripciones
            ->groupBy('usuario_id')
            ->filter(fn (Collection $items) => blank($items->first()->user?->phone))
            ->count();

        if ($padresSinTelefono === $inscripciones->groupBy('usuario_id')->count()) {
            return back()->withErrors([
                'descripcion' => 'Ningún padre del subgrupo tiene teléfono registrado.',
            ])->withInput();
        }

        try {
            DB::beginTransaction();

            $enviados = 0;
            $fallidos = 0;

            foreach ($inscripciones->groupBy('usuario_id') as $inscripcionesPadre) {
                $padre = $inscripcionesPadre->first()->user;

                if (!$padre || blank($padre->phone)) {
                    $fallidos++;
                    continue;
                }

                $nombresHijos = $inscripcionesPadre
                    ->map(fn ($inscripcion) => trim("{$inscripcion->hijo->nombres}"))
                    ->implode(', ');

                $mensajeWhatsApp = $this->construirMensajeWhatsApp(
                    $padre->name,
                    $nombresHijos,
                    $validated['descripcion'],
                    $subgrupo,
                    $validated['latitud'],
                    $validated['longitud']
                );

                $whatsappEnviado = WhatsAppService::enviarMensajeTrazabilidad($padre->phone, $mensajeWhatsApp);

                Notificacion::create([
                    'hijo_id' => $inscripcionesPadre->first()->hijo_id,
                    'user_id' => $padre->id,
                    'mensaje' => $validated['descripcion'],
                    'celular' => $padre->phone,
                    'estado' => $whatsappEnviado ? 'enviado' : 'fallo',
                ]);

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

                $whatsappEnviado ? $enviados++ : $fallidos++;
            }

            DB::commit();

            $mensajeResultado = "Mensaje enviado a {$enviados} padre(s).";
            if ($fallidos > 0) {
                $mensajeResultado .= " {$fallidos} padre(s) no recibieron el mensaje (sin teléfono o error de envío).";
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
     * Padres (rol=1) con hijos inscritos en el subgrupo.
     */
    private function padresDelSubgrupo(Subgrupo $subgrupo): array
    {
        return $subgrupo->inscripciones()
            ->with(['hijo:id,nombres', 'user:id,name,phone,rol'])
            ->whereHas('user', fn ($query) => $query->where('rol', self::ROL_PADRE))
            ->get()
            ->groupBy('usuario_id')
            ->map(function (Collection $inscripciones) {
                $padre = $inscripciones->first()->user;

                return [
                    'id' => $padre->id,
                    'name' => $padre->name,
                    'phone' => $padre->phone,
                    'hijos' => $inscripciones->map(
                        fn ($inscripcion) => trim("{$inscripcion->hijo->nombres}")
                    )->values(),
                ];
            })
            ->values()
            ->all();
    }

    private function construirMensajeWhatsApp(
        string $nombrePadre,
        string $nombresHijos,
        string $descripcion,
        Subgrupo $subgrupo,
        float $latitud,
        float $longitud
    ): string {
        $mensaje = "Sr(a) {$nombrePadre}, información de sus hijo(s) ({$nombresHijos}): {$descripcion}";
        $mensaje .= "\n\n📍 Ubicación: https://maps.google.com/maps?q={$latitud},{$longitud}";
        $mensaje .= "\nCoordenadas: Lat {$latitud}, Lng {$longitud}";
        $mensaje .= "\n\n🌎 Subgrupo: {$subgrupo->nombre}";
        $mensaje .= "\n👥 Grupo: {$subgrupo->grupo->nombre}";
        $mensaje .= "\n⏰ " . now('America/Lima')->format('d/m/Y H:i:s');
        $mensaje .= "\n\nSistema de Trazabilidad - Viajes Roxana";

        return $mensaje;
    }
}
