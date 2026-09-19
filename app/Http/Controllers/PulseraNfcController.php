<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class PulseraNfcController extends Controller
{
    private const TIPOS_FISICOS = ['Correa', 'Sin correa', 'Con hueco', 'Tarjeta'];

    public function index(Request $request)
    {
        $pulseras = PulseraNfc::query()
            ->select([
                'id',
                'hijo_id',
                'participante_id',
                'tipo',
                'equipaje_id',
                'nombre',
                'token',
                'estado',
                'created_at',
            ])
            ->with([
                'hijo:id,nombres,doc_numero,user_id',
                'hijo.user:id,name',
                'participante:id,nombres,doc_numero,grupo_id,subgrupo_id,estado',
                'participante.grupo:id,nombre',
                'participante.subgrupo:id,nombre',
                'equipaje:id,hijo_id,tip_maleta,num_etiqueta,color,marca',
                'equipaje.hijo:id,nombres,doc_numero,user_id',
                'equipaje.hijo.user:id,name',
            ])
            ->buscar($request->input('search'))
            ->porEstado($request->input('estado'))
            // id como desempate: el alta masiva comparte created_at y OFFSET repetiría filas.
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(10)
            ->withQueryString();

        $pulseras->getCollection()->each(function (PulseraNfc $pulsera) {
            $pulsera->equipaje?->setAppends([]);
        });

        return Inertia::render('PulseraNfc/Index', [
            'pulseras' => $pulseras,
            'filters' => $request->only(['search', 'estado']),
            'asignadasCount' => PulseraNfc::query()
                ->where('estado', PulseraNfc::ESTADO_ASIGNADA)
                ->count(),
            'hijos' => $this->getHijosForForm(),
            'participantes' => $this->getParticipantesForForm(),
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
        $now = now();

        $filas = array_map(
            fn (string $token) => [
                'nombre' => $validated['nombre'],
                'token' => $token,
                'tipo' => PulseraNfc::TIPO_ALUMNO,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            $this->generateUniqueTokens($cantidad)
        );

        DB::transaction(fn () => PulseraNfc::insert($filas));

        $mensaje = $cantidad === 1
            ? 'Ficha NFC creada exitosamente.'
            : "{$cantidad} pulseras NFC creadas exitosamente.";

        return Redirect::route('Fichas-nfc.index')
            ->with('success', $mensaje);
    }

    public function update(
        Request $request,
        PulseraNfc $pulsera,
        AssignPulseraAlumno $assignPulseraAlumno
    ) {
        $request->merge([
            'tipo' => $request->input('tipo') ?: PulseraNfc::TIPO_ALUMNO,
            'hijo_id' => $request->input('hijo_id') ?: null,
            'participante_id' => $request->input('participante_id') ?: null,
            'equipaje_id' => $request->input('equipaje_id') ?: null,
        ]);

        $validated = $request->validate(
            $this->updateRules(),
            $this->updateValidationMessages(),
            $this->updateValidationAttributes()
        );

        $validated['tipo'] = (int) $validated['tipo'];
        $validated['estado'] = (int) $validated['estado'];
        $validated['hijo_id'] = $validated['hijo_id'] ?? null;
        $validated['participante_id'] = $validated['participante_id'] ?? null;
        $validated['equipaje_id'] = $validated['equipaje_id'] ?? null;

        if ($validated['tipo'] === PulseraNfc::TIPO_ALUMNO) {
            if ($validated['equipaje_id']) {
                throw ValidationException::withMessages([
                    'equipaje_id' => 'Una pulsera de alumno no puede asignarse a una maleta.',
                ]);
            }

            $assignPulseraAlumno->updateInventoryDestination(
                $pulsera->id,
                $validated['nombre'],
                $validated['estado'],
                $validated['hijo_id'] ? (int) $validated['hijo_id'] : null,
                $validated['participante_id'] ? (int) $validated['participante_id'] : null
            );

            return Redirect::route('Fichas-nfc.index')
                ->with('success', 'Ficha NFC actualizada exitosamente.');
        }

        DB::transaction(function () use ($validated, $pulsera) {
            $pulsera = PulseraNfc::query()->lockForUpdate()->findOrFail($pulsera->id);

            if ($validated['equipaje_id']) {
                Equipaje::query()->lockForUpdate()->findOrFail($validated['equipaje_id']);
            }

            $this->validarAsignacionMaleta($validated, $pulsera);

            $validated['hijo_id'] = null;
            $validated['participante_id'] = null;
            $teniaDestino = $pulsera->tieneDestinoAsignado();

            $pulsera->fill($validated);
            $pulsera->sincronizarEstadoConDestino($teniaDestino);
            $pulsera->save();
        });

        return Redirect::route('Fichas-nfc.index')
            ->with('success', 'Ficha NFC actualizada exitosamente.');
    }

    public function liberarAsignadas()
    {
        $liberadas = PulseraNfc::liberarTodasAsignadas();

        $mensaje = $liberadas === 0
            ? 'No hay pulseras en estado asignada para liberar.'
            : ($liberadas === 1
                ? 'Se liberó 1 pulsera NFC. Quedó disponible y sin destino.'
                : "Se liberaron {$liberadas} pulseras NFC. Quedaron disponibles y sin destino.");

        return Redirect::route('Fichas-nfc.index')
            ->with('success', $mensaje);
    }

    public function destroy(PulseraNfc $pulsera)
    {
        $pulsera->delete();

        return Redirect::route('Fichas-nfc.index')
            ->with('success', 'Ficha NFC eliminada exitosamente.');
    }

    /**
     * Genera N tokens en memoria y comprueba colisiones con una sola consulta.
     */
    private function generateUniqueTokens(int $cantidad): array
    {
        $tokens = [];

        while (count($tokens) < $cantidad) {
            $candidates = [];
            $faltan = $cantidad - count($tokens);

            for ($i = 0; $i < $faltan; $i++) {
                $candidates[] = strtoupper(str_replace('-', '', (string) Str::uuid()));
            }

            $existentes = PulseraNfc::query()
                ->whereIn('token', $candidates)
                ->pluck('token')
                ->all();

            foreach ($candidates as $token) {
                if (! isset($tokens[$token]) && ! in_array($token, $existentes, true)) {
                    $tokens[$token] = $token;
                }
            }
        }

        return array_values($tokens);
    }

    private function storeRules(): array
    {
        return [
            'nombre' => ['required', 'string', Rule::in(self::TIPOS_FISICOS)],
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
            'participante_id' => [
                'nullable',
                'integer',
                Rule::exists('participantes', 'id')->where('estado', Participante::ESTADO_PENDIENTE),
            ],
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
            'nombre.required' => 'El tipo físico es obligatorio.',
            'nombre.max' => 'El tipo físico no puede tener más de 255 caracteres.',
            'estado.required' => 'El estado es obligatorio.',
            'estado.in' => 'El estado seleccionado no es válido.',
            'tipo.required' => 'El destino es obligatorio.',
            'tipo.in' => 'El destino seleccionado no es válido.',
            'hijo_id.exists' => 'El hijo seleccionado no es válido.',
            'participante_id.exists' => 'El participante pendiente seleccionado no es válido.',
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
            'nombre' => 'tipo físico',
            'estado' => 'estado',
            'tipo' => 'destino',
            'hijo_id' => 'hijo',
            'participante_id' => 'participante pendiente',
            'equipaje_id' => 'maleta',
        ];
    }

    private function getHijosForForm()
    {
        return Hijo::query()
            ->select(['id', 'nombres', 'doc_numero', 'doc_tipo', 'user_id'])
            ->with('user:id,name')
            ->orderBy('nombres')
            ->get();
    }

    private function getEquipajesForForm()
    {
        return Equipaje::query()
            ->select([
                'id',
                'hijo_id',
                'tip_maleta',
                'num_etiqueta',
                'color',
                'marca',
            ])
            ->with([
                'hijo:id,nombres,doc_numero,user_id',
                'hijo.user:id,name',
            ])
            ->orderByDesc('created_at')
            ->get()
            ->each(fn (Equipaje $equipaje) => $equipaje->setAppends([]));
    }

    private function getParticipantesForForm()
    {
        return Participante::query()
            ->pendientes()
            ->select(['id', 'nombres', 'doc_numero', 'doc_tipo', 'grupo_id', 'subgrupo_id'])
            ->with(['grupo:id,nombre', 'subgrupo:id,nombre'])
            ->orderBy('nombres')
            ->get();
    }

    private function validarAsignacionMaleta(array $validated, PulseraNfc $pulsera): void
    {
        if ($validated['hijo_id'] || $validated['participante_id']) {
            throw ValidationException::withMessages([
                'hijo_id' => 'Una pulsera de maleta no puede asignarse a un alumno.',
                'equipaje_id' => 'Solo puedes asignar la pulsera a un destino a la vez.',
            ]);
        }

        if ($validated['equipaje_id']) {
            $existeOtraPulsera = PulseraNfc::query()
                ->where('equipaje_id', $validated['equipaje_id'])
                ->whereKeyNot($pulsera->id)
                ->exists();

            if ($existeOtraPulsera) {
                throw ValidationException::withMessages([
                    'equipaje_id' => 'La maleta seleccionada ya tiene una ficha NFC asignada.',
                ]);
            }
        }
    }
}
