<?php

namespace App\Http\Controllers;

use App\Models\PulseraNfc;
use App\Models\Hijo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PulseraNfcController extends Controller
{
    private const TIPOS = ['Correa', 'Sin correa', 'Con hueco'];

    public function index(Request $request)
    {
        $query = PulseraNfc::query()->with([
            'hijo:id,nombres,doc_numero,user_id',
            'hijo.user:id,name',
        ]);

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('nombre', 'like', "%{$search}%")
                    ->orWhere('token', 'like', "%{$search}%")
                    ->orWhereHas('hijo', function ($hijoQuery) use ($search) {
                        $hijoQuery->where('nombres', 'like', "%{$search}%")
                            ->orWhere('doc_numero', 'like', "%{$search}%");
                    });
            });
        }

        $pulseras = $query->orderBy('created_at', 'desc')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('PulseraNfc/Index', [
            'pulseras' => $pulseras,
            'filters' => $request->only(['search']),
            'hijos' => $this->getHijosForForm(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate(
            $this->storeRules(),
            $this->storeValidationMessages(),
            $this->storeValidationAttributes()
        );

        $cantidad = (int) $validated['cantidad'];

        DB::transaction(function () use ($validated, $cantidad) {
            for ($i = 0; $i < $cantidad; $i++) {
                PulseraNfc::create([
                    'nombre' => $validated['nombre'],
                    'token' => $this->generateUniqueToken(),
                    'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                ]);
            }
        });

        $mensaje = $cantidad === 1
            ? 'Pulsera NFC creada exitosamente.'
            : "{$cantidad} pulseras NFC creadas exitosamente.";

        return Redirect::route('pulseras-nfc.index')
            ->with('success', $mensaje);
    }

    public function update(Request $request, PulseraNfc $pulseras_nfc)
    {
        $request->merge([
            'hijo_id' => $request->input('hijo_id') ?: null,
        ]);

        $validated = $request->validate(
            $this->updateRules(),
            $this->updateValidationMessages(),
            $this->updateValidationAttributes()
        );

        $validated['hijo_id'] = $validated['hijo_id'] ?? null;

        if ($validated['hijo_id']) {
            $validated['estado'] = PulseraNfc::ESTADO_ASIGNADA;
        } elseif ($pulseras_nfc->hijo_id && !$validated['hijo_id']) {
            $validated['estado'] = PulseraNfc::ESTADO_DISPONIBLE;
        }

        $pulseras_nfc->update($validated);

        return Redirect::route('pulseras-nfc.index')
            ->with('success', 'Pulsera NFC actualizada exitosamente.');
    }

    public function destroy(PulseraNfc $pulseras_nfc)
    {
        $pulseras_nfc->delete();

        return Redirect::route('pulseras-nfc.index')
            ->with('success', 'Pulsera NFC eliminada exitosamente.');
    }

    private function generateUniqueToken(): string
    {
        do {
            // UUID sin guiones: 32 caracteres hex, único y apto para etiquetas NFC.
            $token = strtoupper(str_replace('-', '', (string) Str::uuid()));
        } while (PulseraNfc::where('token', $token)->exists());

        return $token;
    }

    private function storeRules(): array
    {
        return [
            'nombre' => ['required', 'string', Rule::in(self::TIPOS)],
            'cantidad' => ['required', 'integer', 'min:1', 'max:500'],
        ];
    }

    private function updateRules(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:255'],
            'estado' => ['required', 'integer', Rule::in(array_keys(PulseraNfc::ESTADOS))],
            'hijo_id' => ['nullable', 'integer', 'exists:hijos,id'],
        ];
    }

    private function storeValidationMessages(): array
    {
        return [
            'nombre.required' => 'El tipo es obligatorio.',
            'nombre.in' => 'El tipo seleccionado no es válido.',
            'cantidad.required' => 'La cantidad es obligatoria.',
            'cantidad.integer' => 'La cantidad debe ser un número entero.',
            'cantidad.min' => 'Debes registrar al menos 1 pulsera.',
            'cantidad.max' => 'No puedes registrar más de 500 pulseras a la vez.',
        ];
    }

    private function updateValidationMessages(): array
    {
        return [
            'nombre.required' => 'El nombre es obligatorio.',
            'nombre.max' => 'El nombre no puede tener más de 255 caracteres.',
            'estado.required' => 'El estado es obligatorio.',
            'estado.in' => 'El estado seleccionado no es válido.',
            'hijo_id.exists' => 'El hijo seleccionado no es válido.',
        ];
    }

    private function storeValidationAttributes(): array
    {
        return [
            'nombre' => 'tipo',
            'cantidad' => 'cantidad',
        ];
    }

    private function updateValidationAttributes(): array
    {
        return [
            'nombre' => 'nombre',
            'estado' => 'estado',
            'hijo_id' => 'hijo',
        ];
    }

    private function getHijosForForm()
    {
        return Hijo::with([
            'user:id,name',
            'inscripciones:id,hijo_id,paquete_id',
            'inscripciones.paquete:id,nombre',
        ])
            ->orderBy('nombres')
            ->get(['id', 'nombres', 'doc_numero', 'doc_tipo', 'user_id']);
    }
}
