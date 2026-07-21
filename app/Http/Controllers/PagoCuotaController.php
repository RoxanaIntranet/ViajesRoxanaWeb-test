<?php

namespace App\Http\Controllers;

use App\Models\Pago;
use App\Models\PagoCuota;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\ValidationException;

class PagoCuotaController extends Controller
{
    public function store(Request $request, Pago $pago)
    {
        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $validated = $this->normalizePayload($validated);
        $this->assertMontoNoExcedeSaldo($pago, (float) $validated['monto']);

        $validated['pago_id'] = $pago->id;
        $validated['created_by'] = Auth::id();

        PagoCuota::create($validated);
        $pago->syncEstadoFromCuotas();

        return Redirect::route('pagos.index')
            ->with('success', 'Cuota registrada exitosamente.');
    }

    public function destroy(Pago $pago, PagoCuota $pagoCuota)
    {
        if ($pagoCuota->pago_id !== $pago->id) {
            abort(404);
        }

        $pagoCuota->delete();
        $pago->syncEstadoFromCuotas();

        return Redirect::route('pagos.index')
            ->with('success', 'Cuota eliminada exitosamente.');
    }

    private function rules(): array
    {
        return [
            'fecha' => ['required', 'date'],
            'monto' => ['required', 'numeric', 'min:0.01'],
            'descripcion' => ['nullable', 'string'],
        ];
    }

    private function validationMessages(): array
    {
        return [
            'fecha.required' => 'La fecha es obligatoria.',
            'fecha.date' => 'La fecha no es válida.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser numérico.',
            'monto.min' => 'El monto debe ser mayor a 0.',
            'descripcion.string' => 'La descripción debe ser texto válido.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'fecha' => 'fecha',
            'monto' => 'monto',
            'descripcion' => 'descripción',
        ];
    }

    private function normalizePayload(array $validated): array
    {
        $validated['descripcion'] = isset($validated['descripcion'])
            ? trim((string) $validated['descripcion']) ?: null
            : null;

        return $validated;
    }

    private function assertMontoNoExcedeSaldo(Pago $pago, float $monto): void
    {
        $saldoPendiente = max((float) $pago->monto - $pago->totalPagado(), 0);

        if ($monto > $saldoPendiente) {
            throw ValidationException::withMessages([
                'monto' => "El monto no puede superar el saldo pendiente ({$saldoPendiente}).",
            ]);
        }
    }
}
