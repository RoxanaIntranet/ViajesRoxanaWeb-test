<?php

namespace App\Http\Controllers;

use App\Models\Equipaje;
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
            'equipaje:id,hijo_id,tip_maleta,num_etiqueta,color,marca',
            'equipaje.hijo:id,nombres,doc_numero,user_id',
            'equipaje.hijo.user:id,name',
        ]);

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('nombre', 'like', "%{$search}%")
                    ->orWhere('token', 'like', "%{$search}%")
                    ->orWhereRaw(
                        'CASE WHEN tipo = ? THEN ? WHEN tipo = ? THEN ? ELSE ? END like ?',
                        [
                            PulseraNfc::TIPO_ALUMNO,
                            'Alumno',
                            PulseraNfc::TIPO_MALETA,
                            'Maleta',
                            '',
                            "%{$search}%",
                        ]
                    )
                    ->orWhereHas('hijo', function ($hijoQuery) use ($search) {
                        $hijoQuery->where('nombres', 'like', "%{$search}%")
                            ->orWhere('doc_numero', 'like', "%{$search}%");
                    })
                    ->orWhereHas('equipaje', function ($equipajeQuery) use ($search) {
                        $equipajeQuery->where('tip_maleta', 'like', "%{$search}%")
                            ->orWhere('num_etiqueta', 'like', "%{$search}%")
                            ->orWhere('color', 'like', "%{$search}%")
                            ->orWhere('marca', 'like', "%{$search}%")
                            ->orWhereHas('hijo', function ($hijoQuery) use ($search) {
                                $hijoQuery->where('nombres', 'like', "%{$search}%")
                                    ->orWhere('doc_numero', 'like', "%{$search}%");
                            });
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
            'equipajes' => $this->getEquipajesForForm(),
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
            'tipo' => $request->input('tipo') ?: PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $request->input('hijo_id') ?: null,
            'equipaje_id' => $request->input('equipaje_id') ?: null,
        ]);

        $validated = $request->validate(
            $this->updateRules(),
            $this->updateValidationMessages(),
            $this->updateValidationAttributes()
        );

        $validated['tipo'] = (int) ($validated['tipo'] ?? PulseraNfc::TIPO_ALUMNO);
        $validated['hijo_id'] = $validated['hijo_id'] ?? null;
        $validated['equipaje_id'] = $validated['equipaje_id'] ?? null;

        $this->validarAsignacion($validated, $pulseras_nfc);

        if ($validated['tipo'] === PulseraNfc::TIPO_ALUMNO) {
            $validated['equipaje_id'] = null;
        } else {
            $validated['hijo_id'] = null;
        }

        if ($this->tieneDestinoAsignado($validated)) {
            $validated['estado'] = PulseraNfc::ESTADO_ASIGNADA;
        } elseif ($this->tieneDestinoAsignado([
            'tipo' => $pulseras_nfc->tipo,
            'hijo_id' => $pulseras_nfc->hijo_id,
            'equipaje_id' => $pulseras_nfc->equipaje_id,
        ])) {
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
            'tipo' => ['required', 'integer', Rule::in(array_keys(PulseraNfc::TIPOS))],
            'hijo_id' => ['nullable', 'integer', 'exists:hijos,id'],
            'equipaje_id' => ['nullable', 'integer', 'exists:equipajes,id'],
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
            'tipo.required' => 'El destino es obligatorio.',
            'tipo.in' => 'El destino seleccionado no es válido.',
            'hijo_id.exists' => 'El hijo seleccionado no es válido.',
            'equipaje_id.exists' => 'La maleta seleccionada no es válida.',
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
            'tipo' => 'destino',
            'hijo_id' => 'hijo',
            'equipaje_id' => 'maleta',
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

    private function getEquipajesForForm()
    {
        return Equipaje::with([
            'hijo:id,nombres,doc_numero,user_id',
            'hijo.user:id,name',
        ])
            ->orderByDesc('created_at')
            ->get([
                'id',
                'hijo_id',
                'tip_maleta',
                'num_etiqueta',
                'color',
                'marca',
            ]);
    }

    private function validarAsignacion(array $validated, PulseraNfc $pulsera): void
    {
        if ($validated['hijo_id'] && $validated['equipaje_id']) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'hijo_id' => 'Solo puedes asignar la pulsera a un destino a la vez.',
                'equipaje_id' => 'Solo puedes asignar la pulsera a un destino a la vez.',
            ]);
        }

        if ($validated['tipo'] === PulseraNfc::TIPO_ALUMNO && $validated['equipaje_id']) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'equipaje_id' => 'Una pulsera de alumno no puede asignarse a una maleta.',
            ]);
        }

        if ($validated['tipo'] === PulseraNfc::TIPO_MALETA && $validated['hijo_id']) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'hijo_id' => 'Una pulsera de maleta no puede asignarse a un hijo.',
            ]);
        }

        if ($validated['tipo'] === PulseraNfc::TIPO_MALETA && $validated['equipaje_id']) {
            $existeOtraPulsera = PulseraNfc::query()
                ->where('equipaje_id', $validated['equipaje_id'])
                ->whereKeyNot($pulsera->id)
                ->exists();

            if ($existeOtraPulsera) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'equipaje_id' => 'La maleta seleccionada ya tiene una pulsera NFC asignada.',
                ]);
            }
        }
    }

    private function tieneDestinoAsignado(array $data): bool
    {
        return (int) ($data['tipo'] ?? PulseraNfc::TIPO_ALUMNO) === PulseraNfc::TIPO_MALETA
            ? !empty($data['equipaje_id'])
            : !empty($data['hijo_id']);
    }
}
