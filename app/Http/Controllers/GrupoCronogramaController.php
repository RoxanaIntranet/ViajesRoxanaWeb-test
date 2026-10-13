<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\GrupoCronograma;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GrupoCronogramaController extends Controller
{
    public function index(Grupo $grupo): Response
    {
        $grupo->load('paquete:id,nombre,destino');

        return Inertia::render('Grupos/Cronograma', [
            'grupo' => $grupo,
            'esUnSoloDia' => $grupo->esViajeDeUnSoloDia(),
            'dias' => $grupo->cronogramaAgrupadoPorDia(),
        ]);
    }

    public function store(Request $request, Grupo $grupo)
    {
        $validated = $this->validarMensaje($request, $grupo);
        $fecha = $this->fechaDelItem($grupo, $validated['fecha'] ?? null);

        $this->validarOrdenHora($grupo, $fecha, $validated['hora']);

        GrupoCronograma::create([
            'grupo_id' => $grupo->id,
            'fecha' => $fecha,
            'hora' => $validated['hora'],
            'mensaje' => $validated['mensaje'],
        ]);

        return back()->with('success', 'Aviso agregado al cronograma.');
    }

    public function update(Request $request, Grupo $grupo, GrupoCronograma $grupoCronograma)
    {
        $this->ensurePerteneceAlGrupo($grupo, $grupoCronograma);

        $validated = $this->validarMensaje($request, $grupo);
        $fecha = $this->fechaDelItem($grupo, $validated['fecha'] ?? $grupoCronograma->fecha->toDateString());

        // Solo se mueve este aviso. Un cambio de hora no recorre el resto del día.
        $this->validarOrdenHora($grupo, $fecha, $validated['hora'], $grupoCronograma->id);

        $grupoCronograma->update([
            'fecha' => $fecha,
            'hora' => $validated['hora'],
            'mensaje' => $validated['mensaje'],
        ]);

        return back()->with('success', 'Aviso actualizado.');
    }

    public function destroy(Grupo $grupo, GrupoCronograma $grupoCronograma)
    {
        $this->ensurePerteneceAlGrupo($grupo, $grupoCronograma);

        $grupoCronograma->delete();

        return back()->with('success', 'Aviso eliminado del cronograma.');
    }

    private function validarMensaje(Request $request, Grupo $grupo): array
    {
        $this->normalizarHora($request);
        $request->merge([
            'mensaje' => trim((string) $request->input('mensaje')),
        ]);

        $inicio = $grupo->fecha_inicio->toDateString();
        $fin = $grupo->fecha_fin->toDateString();

        $limite = WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO;

        return $request->validate([
            'hora' => ['required', 'date_format:H:i'],
            'mensaje' => ['required', 'string', 'max:'.$limite],
            'fecha' => array_filter([
                $grupo->esViajeDeUnSoloDia() ? 'nullable' : 'required',
                'date',
                "after_or_equal:{$inicio}",
                "before_or_equal:{$fin}",
            ]),
        ], [
            'hora.required' => 'Indica la hora del aviso.',
            'hora.date_format' => 'La hora debe tener el formato HH:MM.',
            'mensaje.required' => 'Escribe el aviso para los alumnos.',
            'mensaje.max' => "El aviso no puede superar {$limite} caracteres.",
            'fecha.required' => 'El aviso debe pertenecer a un día del viaje.',
            'fecha.after_or_equal' => 'La fecha no está dentro del viaje.',
            'fecha.before_or_equal' => 'La fecha no está dentro del viaje.',
        ]);
    }

    /**
     * El cronograma del día va de la primera hora a la última, sin duplicados.
     * Al crear, la hora debe ser posterior al último aviso. Al editar, debe
     * quedar entre el anterior y el siguiente: los demás horarios no se tocan.
     */
    private function validarOrdenHora(Grupo $grupo, string $fecha, string $hora, ?int $exceptoId = null): void
    {
        $delDia = GrupoCronograma::query()
            ->where('grupo_id', $grupo->id)
            ->whereDate('fecha', $fecha)
            ->orderBy('hora')
            ->orderBy('id')
            ->get();

        if ($exceptoId === null) {
            $ultimo = $delDia->last();

            if ($ultimo && $hora <= $ultimo->horaCorta()) {
                throw ValidationException::withMessages([
                    'hora' => "La hora debe ser posterior a {$ultimo->horaCorta()}, el último aviso del día.",
                ]);
            }

            return;
        }

        $indice = $delDia->search(fn (GrupoCronograma $item) => $item->id === $exceptoId);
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

    private function ensurePerteneceAlGrupo(Grupo $grupo, GrupoCronograma $item): void
    {
        if ($item->grupo_id !== $grupo->id) {
            abort(404);
        }
    }
}
