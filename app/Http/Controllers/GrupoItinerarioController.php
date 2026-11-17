<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\GrupoItinerario;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GrupoItinerarioController extends Controller
{
    public function index(Grupo $grupo): Response
    {
        $grupo->load('paquete:id,nombre,destino');

        $itemsPorFecha = $grupo->itinerarios
            ->groupBy(fn (GrupoItinerario $item) => $item->fecha->toDateString());

        $dias = $grupo->diasDelViaje()->values()->map(function ($dia, $indice) use ($itemsPorFecha) {
            $fecha = $dia->toDateString();

            return [
                'fecha' => $fecha,
                'numero' => $indice + 1,
                'etiqueta' => ucfirst($dia->copy()->locale('es')->isoFormat('dddd D [de] MMMM')),
                'items' => $itemsPorFecha
                    ->get($fecha, collect())
                    ->map(fn (GrupoItinerario $item) => $item->toListado())
                    ->values(),
            ];
        });

        return Inertia::render('Grupos/Itinerario', [
            'grupo' => $grupo,
            'esUnSoloDia' => $grupo->esViajeDeUnSoloDia(),
            'dias' => $dias,
        ]);
    }

    public function store(Request $request, Grupo $grupo)
    {
        $validated = $this->validarMensaje($request, $grupo);
        $fecha = $this->fechaDelItem($grupo, $validated['fecha'] ?? null);

        $this->validarOrdenHora($grupo, $fecha, $validated['hora']);

        GrupoItinerario::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => $validated['hora'],
            'titulo' => $this->titulo($validated),
            'mensaje' => $validated['mensaje'],
            'visibility' => $validated['visibility'] ?? 'child',
            'usar_plantilla' => $this->usarPlantilla($request),
        ]);

        return back()->with('success', 'Mensaje agregado al itinerario.');
    }

    public function update(Request $request, Grupo $grupo, GrupoItinerario $grupoItinerario)
    {
        $this->ensurePerteneceAlGrupo($grupo, $grupoItinerario);

        $validated = $this->validarMensaje($request, $grupo);
        $fecha = $this->fechaDelItem($grupo, $validated['fecha'] ?? $grupoItinerario->fecha->toDateString());

        // Solo se mueve este hito. Un retraso no recorre el resto del día.
        $this->validarOrdenHora($grupo, $fecha, $validated['hora'], $grupoItinerario->id);

        $grupoItinerario->update([
            'fecha' => $fecha,
            'hora' => $validated['hora'],
            'titulo' => $this->titulo($validated),
            'mensaje' => $validated['mensaje'],
            'visibility' => $validated['visibility'] ?? $grupoItinerario->visibility ?? 'child',
            'usar_plantilla' => $this->usarPlantilla($request, $grupoItinerario->usaPlantilla()),
        ]);

        return back()->with('success', 'Mensaje actualizado.');
    }

    public function destroy(Grupo $grupo, GrupoItinerario $grupoItinerario)
    {
        $this->ensurePerteneceAlGrupo($grupo, $grupoItinerario);

        $grupoItinerario->delete();

        return back()->with('success', 'Mensaje eliminado del itinerario.');
    }

    private function validarMensaje(Request $request, Grupo $grupo): array
    {
        $this->normalizarHora($request);
        $request->merge([
            'mensaje' => trim((string) $request->input('mensaje')),
            'titulo' => trim((string) $request->input('titulo', '')),
        ]);

        $inicio = $grupo->fecha_inicio->toDateString();
        $fin = $grupo->fecha_fin->toDateString();

        $limite = WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO;

        return $request->validate([
            'hora' => ['required', 'date_format:H:i'],
            'titulo' => ['nullable', 'string', 'max:80'],
            'mensaje' => ['required', 'string', 'max:'.$limite],
            'visibility' => ['nullable', Rule::in(GrupoItinerario::VISIBILIDADES)],
            'usar_plantilla' => ['sometimes', 'boolean'],
            'fecha' => array_filter([
                $grupo->esViajeDeUnSoloDia() ? 'nullable' : 'required',
                'date',
                "after_or_equal:{$inicio}",
                "before_or_equal:{$fin}",
            ]),
        ], [
            'hora.required' => 'Indica la hora del mensaje.',
            'hora.date_format' => 'La hora debe tener el formato HH:MM.',
            'titulo.max' => 'El título no puede superar 80 caracteres.',
            'mensaje.required' => 'Escribe el mensaje para los padres.',
            'mensaje.max' => "El mensaje no puede superar {$limite} caracteres.",
            'fecha.required' => 'El mensaje debe pertenecer a un día del viaje.',
            'fecha.after_or_equal' => 'La fecha no está dentro del viaje.',
            'fecha.before_or_equal' => 'La fecha no está dentro del viaje.',
        ]);
    }

    /**
     * Si no escriben título, el padre igual ve un nombre corto sacado del mensaje.
     *
     * @param  array{titulo?:string,mensaje:string}  $validated
     */
    private function titulo(array $validated): string
    {
        $titulo = trim((string) ($validated['titulo'] ?? ''));
        if ($titulo !== '') {
            return $titulo;
        }

        $texto = trim(preg_replace('/\s+/', ' ', $validated['mensaje']) ?? '');
        if (mb_strlen($texto) > 80) {
            $texto = mb_substr($texto, 0, 77).'…';
        }

        return $texto !== '' ? $texto : 'Aviso';
    }

    /**
     * El itinerario del día va de la primera hora a la última, sin duplicados.
     * Al crear, la hora debe ser posterior al último mensaje. Al editar, debe
     * quedar entre el anterior y el siguiente: los demás horarios no se tocan.
     */
    private function validarOrdenHora(Grupo $grupo, string $fecha, string $hora, ?int $exceptoId = null): void
    {
        $delDia = GrupoItinerario::query()
            ->where('grupo_id', $grupo->id)
            ->whereDate('fecha', $fecha)
            ->orderBy('hora')
            ->orderBy('id')
            ->get();

        if ($exceptoId === null) {
            $ultimo = $delDia->last();

            if ($ultimo && $hora <= $ultimo->horaCorta()) {
                throw ValidationException::withMessages([
                    'hora' => "La hora debe ser posterior a {$ultimo->horaCorta()}, el último mensaje del día.",
                ]);
            }

            return;
        }

        $indice = $delDia->search(fn (GrupoItinerario $item) => $item->id === $exceptoId);
        $anterior = $indice > 0 ? $delDia->get($indice - 1) : null;
        $siguiente = ($indice !== false && $indice < $delDia->count() - 1)
            ? $delDia->get($indice + 1)
            : null;

        if ($anterior && $hora <= $anterior->horaCorta()) {
            throw ValidationException::withMessages([
                'hora' => "La hora debe ser posterior a {$anterior->horaCorta()}.",
            ]);
        }

        if ($siguiente && $hora >= $siguiente->horaCorta()) {
            throw ValidationException::withMessages([
                'hora' => "La hora debe ser anterior a {$siguiente->horaCorta()}. El resto del día no se recorre.",
            ]);
        }
    }

    /** En un solo día la fecha es siempre la del grupo. En varios días, la del acordeón. */
    private function fechaDelItem(Grupo $grupo, ?string $fecha): string
    {
        if ($grupo->esViajeDeUnSoloDia()) {
            return $grupo->fecha_inicio->toDateString();
        }

        return $fecha;
    }

    private function normalizarHora(Request $request): void
    {
        $hora = $request->input('hora');

        if (is_string($hora) && preg_match('/^\d{2}:\d{2}:\d{2}$/', $hora)) {
            $request->merge(['hora' => substr($hora, 0, 5)]);
        }
    }

    /**
     * Si el formulario no manda el check, el aviso sigue con plantilla.
     * Al editar, se conserva la marca que ya tenía el mensaje.
     */
    private function usarPlantilla(Request $request, bool $siNoViene = true): bool
    {
        if (! $request->exists('usar_plantilla')) {
            return $siNoViene;
        }

        return $request->boolean('usar_plantilla');
    }

    private function ensurePerteneceAlGrupo(Grupo $grupo, GrupoItinerario $item): void
    {
        if ($item->grupo_id !== $grupo->id) {
            abort(404);
        }
    }
}
