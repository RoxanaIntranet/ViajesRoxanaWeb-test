<?php

namespace App\Http\Controllers;

use App\Jobs\SendTrazabilidadWhatsAppJob;
use App\Models\Subgrupo;
use App\Services\WhatsAppService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class MensajeAlumnoController extends Controller
{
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

        return Inertia::render('MensajesAlumnos/Index', [
            'subgruposActivos' => $subgruposActivos,
        ]);
    }

    public function mensaje(Subgrupo $subgrupo)
    {
        $this->asegurarViajeActivo($subgrupo);

        $subgrupo->load([
            'grupo.paquete:id,nombre,destino',
            'tc:id,name',
        ]);

        $grupo = $subgrupo->grupo;

        return Inertia::render('MensajesAlumnos/Mensaje', [
            'subgrupo' => $subgrupo,
            'alumnos' => $this->alumnosDelSubgrupo($subgrupo),
            // El select usa el cronograma del grupo. Todos los subgrupos comparten esa lista.
            'diasCronograma' => $grupo ? $grupo->cronogramaAgrupadoPorDia() : [],
            'fechaHoy' => Carbon::today()->toDateString(),
            'esUnSoloDia' => $grupo?->esViajeDeUnSoloDia() ?? true,
        ]);
    }

    public function enviar(Request $request, Subgrupo $subgrupo)
    {
        $this->asegurarViajeActivo($subgrupo);

        $limite = WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO;
        $validated = $request->validate([
            'mensaje' => ['required', 'string', 'max:'.$limite],
            'url_mapa' => [
                Rule::requiredIf(fn () => str_contains((string) $request->input('mensaje', ''), '{mapa}')),
                'nullable',
                'url',
                'max:500',
            ],
        ], [
            'mensaje.required' => 'Escribe el mensaje para los alumnos.',
            'mensaje.max' => "El mensaje no puede superar {$limite} caracteres.",
            'url_mapa.required' => 'Pega el enlace del mapa porque el mensaje usa {mapa}.',
            'url_mapa.url' => 'El enlace del mapa debe ser una URL válida.',
        ]);

        if (filled($validated['url_mapa'] ?? null)) {
            $subgrupo->update(['url_mapa' => $validated['url_mapa']]);
        }

        $subgrupo->load('grupo:id,nombre');
        $destinatarios = $this->destinatariosDelSubgrupo($subgrupo);

        if ($destinatarios->isEmpty()) {
            return back()->withErrors([
                'mensaje' => 'Ningún alumno del subgrupo tiene celular registrado.',
            ])->withInput();
        }

        foreach ($destinatarios as $destinatario) {
            SendTrazabilidadWhatsAppJob::enqueue(
                $destinatario['hijo_id'],
                $destinatario['user_id'],
                $destinatario['telefono'],
                $validated['mensaje'],
                WhatsAppService::armarMensajeAlumno(
                    $validated['mensaje'],
                    $destinatario['nombres_alumnos'],
                    $destinatario['nombre_padre'],
                    $subgrupo->grupo?->nombre ?? '',
                    $subgrupo->nombre,
                    (string) ($validated['url_mapa'] ?? ''),
                ),
                'mensaje-alumno',
                'alumno',
                $subgrupo->id,
                $destinatario['hijos_ids'],
            );
        }

        $sinCelular = $subgrupo->inscripciones()
            ->whereHas('hijo', fn ($query) => $query->whereNull('celular')->orWhere('celular', ''))
            ->count();

        $resultado = 'Se está enviando WhatsApp a '.$destinatarios->count().' alumno(s).';
        if ($sinCelular > 0) {
            $resultado .= " {$sinCelular} alumno(s) no tienen celular.";
        }

        return redirect()
            ->route('mensajes-alumnos.index')
            ->with('success', $resultado);
    }

    private function alumnosDelSubgrupo(Subgrupo $subgrupo): array
    {
        return $this->inscripcionesDelSubgrupo($subgrupo)
            ->map(fn ($inscripcion) => [
                'id' => $inscripcion->hijo->id,
                'nombre' => $inscripcion->hijo->nombres,
                'celular' => $inscripcion->hijo->celular,
            ])
            ->values()
            ->all();
    }

    /**
     * Un mismo celular recibe un solo WhatsApp. Si está repetido, el hueco
     * {hijo} incluye los nombres de todos los alumnos asociados.
     */
    private function destinatariosDelSubgrupo(Subgrupo $subgrupo): Collection
    {
        return $this->inscripcionesDelSubgrupo($subgrupo)
            ->filter(fn ($inscripcion) => filled($inscripcion->hijo->celular))
            ->groupBy(fn ($inscripcion) => WhatsAppService::formatPhoneE164($inscripcion->hijo->celular))
            ->filter(fn (Collection $inscripciones, string $telefono) => $telefono !== '')
            ->map(function (Collection $inscripciones, string $telefono) {
                $primera = $inscripciones->first();

                return [
                    'hijo_id' => $primera->hijo_id,
                    'hijos_ids' => $inscripciones->pluck('hijo_id')->map(fn ($id) => (int) $id)->values()->all(),
                    'user_id' => $primera->usuario_id,
                    'telefono' => $telefono,
                    'nombres_alumnos' => $inscripciones
                        ->pluck('hijo.nombres')
                        ->map(fn ($nombre) => WhatsAppService::primerNombreDe((string) $nombre, 'alumno'))
                        ->unique()
                        ->implode(', '),
                    'nombre_padre' => $primera->user?->name ?? '',
                ];
            })
            ->values();
    }

    private function inscripcionesDelSubgrupo(Subgrupo $subgrupo): Collection
    {
        return $subgrupo->inscripciones()
            ->with(['hijo:id,user_id,nombres,celular', 'user:id,name'])
            ->whereHas('hijo')
            ->get();
    }

    private function asegurarViajeActivo(Subgrupo $subgrupo): void
    {
        $estaEnCurso = $subgrupo->activo && $subgrupo->grupo()
            ->whereDate('fecha_inicio', '<=', Carbon::today())
            ->whereDate('fecha_fin', '>=', Carbon::today())
            ->exists();

        abort_unless($estaEnCurso, 404);
    }
}
