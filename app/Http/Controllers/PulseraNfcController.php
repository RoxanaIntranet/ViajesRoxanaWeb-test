<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Actions\AssignPulseraMaleta;
use App\Exports\PulseraNfcExcel;
use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Participante;
use App\Models\PulseraNfc;
use App\Models\Subgrupo;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PulseraNfcController extends Controller
{
    private const TIPOS_FISICOS = ['Correa', 'Sin correa', 'Con hueco', 'Tarjeta'];

    public function index(Request $request)
    {
        $pulseras = $this->inventarioQuery($request)
            ->paginate(10)
            ->withQueryString();

        $this->ocultarAppendsDeEquipaje($pulseras->getCollection());

        $grupoId = $request->integer('grupo_id');
        $writerQueue = $this->inventarioQuery($request)
            ->where('estado', PulseraNfc::ESTADO_ASIGNADA)
            ->where(function (Builder $query) {
                $query->whereNotNull('hijo_id')
                    ->orWhereNotNull('participante_id');
            })
            ->get()
            ->map(fn (PulseraNfc $pulsera) => [
                'id' => $pulsera->id,
                'token' => $pulsera->token,
                'tipo' => $pulsera->tipo,
                'url_publica' => $pulsera->url_publica,
                'alumno' => $pulsera->hijo?->nombres
                    ?? $pulsera->participante?->nombres
                    ?? 'Alumno sin nombre',
            ])
            ->values();

        return Inertia::render('PulseraNfc/Index', [
            'pulseras' => $pulseras,
            'writerQueue' => $writerQueue,
            'filters' => $request->only(['search', 'estado', 'tipo', 'grupo_id', 'subgrupo_id']),
            'grupos' => Grupo::query()->orderBy('nombre')->get(['id', 'nombre']),
            'subgrupos' => $grupoId > 0
                ? Subgrupo::query()
                    ->where('grupo_id', $grupoId)
                    ->orderBy('nombre')
                    ->get(['id', 'nombre', 'grupo_id'])
                : [],
            'asignadasCount' => PulseraNfc::query()
                ->where('estado', PulseraNfc::ESTADO_ASIGNADA)
                ->count(),
            'hijos' => $this->getHijosForForm(),
            'participantes' => $this->getParticipantesForForm(),
            'equipajes' => $this->getEquipajesForForm(),
            'checkIn' => $this->getCheckInData($request),
        ]);
    }

    public function export(Request $request): BinaryFileResponse
    {
        $pulseras = $this->inventarioQuery($request)->get();
        $this->ocultarAppendsDeEquipaje($pulseras);

        $grupoId = $request->integer('grupo_id');
        $subgrupoId = $request->integer('subgrupo_id');

        return PulseraNfcExcel::download(
            $pulseras,
            $grupoId > 0 ? $grupoId : null,
            $subgrupoId > 0 ? $subgrupoId : null
        );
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
        AssignPulseraAlumno $assignPulseraAlumno,
        AssignPulseraMaleta $assignPulseraMaleta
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

        $assignPulseraMaleta->updateInventoryDestination(
            $pulsera->id,
            $validated['nombre'],
            $validated['estado'],
            $validated['hijo_id'] ? (int) $validated['hijo_id'] : null,
            $validated['participante_id'] ? (int) $validated['participante_id'] : null,
            $validated['equipaje_id'] ? (int) $validated['equipaje_id'] : null
        );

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
            'equipaje_id' => [
                'nullable',
                'integer',
                Rule::exists('equipajes', 'id')->where('tip_maleta', Equipaje::TIPO_BODEGA),
            ],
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

    private function inventarioQuery(Request $request): Builder
    {
        return PulseraNfc::query()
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
                'hijo.inscripciones' => fn ($query) => $this->inscripcionesDeViaje($query),
                'participante:id,nombres,doc_numero,grupo_id,subgrupo_id,estado',
                'participante.grupo:id,nombre',
                'participante.subgrupo:id,nombre',
                'equipaje:id,hijo_id,tip_maleta,peso_kg,num_etiqueta,color,marca',
                'equipaje.hijo:id,nombres,doc_numero,user_id',
                'equipaje.hijo.user:id,name',
                'equipaje.hijo.inscripciones' => fn ($query) => $this->inscripcionesDeViaje($query),
            ])
            ->buscar($request->input('search'))
            ->porEstado($request->input('estado'))
            ->porTipo($request->input('tipo'))
            ->porGrupo($request->input('grupo_id'))
            ->porSubgrupo($request->input('subgrupo_id'))
            // id como desempate: el alta masiva comparte created_at y OFFSET repetiría filas.
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    private function ocultarAppendsDeEquipaje(iterable $pulseras): void
    {
        foreach ($pulseras as $pulsera) {
            $pulsera->equipaje?->setAppends([]);
        }
    }

    /**
     * La columna Grupo / Subgrupo usa la inscripción más reciente.
     * Si el filtro apunta a un viaje anterior, la vista elige esa fila.
     */
    private function inscripcionesDeViaje(Relation $query): void
    {
        $query->select(['id', 'hijo_id', 'grupo_id', 'subgrupo_id', 'created_at'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->with([
                'grupo:id,nombre',
                'subgrupo:id,nombre',
            ]);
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
            ->where('tip_maleta', Equipaje::TIPO_BODEGA)
            ->select([
                'id',
                'hijo_id',
                'tip_maleta',
                'peso_kg',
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

    private function getCheckInData(Request $request): array
    {
        $search = trim((string) $request->input('assign_search'));
        $participantes = collect();

        if ($search !== '') {
            $participantes = Participante::query()
                ->where(function ($query) use ($search) {
                    $query->where('doc_numero', 'like', "%{$search}%")
                        ->orWhere('nombres', 'like', "%{$search}%");
                })
                ->where('estado', '!=', Participante::ESTADO_CANCELADO)
                ->with([
                    'grupo:id,nombre,fecha_inicio,fecha_fin',
                    'subgrupo:id,nombre',
                    'inscripcion:id,hijo_id,grupo_id,subgrupo_id',
                    'inscripcion.subgrupo:id,nombre',
                    'hijo:id,nombres',
                    'hijo.pulseraNfc:id,hijo_id,nombre,token,estado,tipo',
                    'hijo.pulserasMaleta:id,hijo_id,nombre,token,estado,tipo,equipaje_id',
                    'hijo.pulserasMaleta.equipaje:id,tip_maleta,peso_kg,num_etiqueta,color,marca',
                    'hijo.equipajes' => fn ($query) => $query
                        ->where('tip_maleta', Equipaje::TIPO_BODEGA)
                        ->select(['id', 'hijo_id', 'tip_maleta', 'peso_kg', 'num_etiqueta', 'color', 'marca'])
                        ->orderByDesc('id'),
                    'hijo.equipajes.pulseraNfc:id,equipaje_id',
                    'pulseraNfc:id,participante_id,nombre,token,estado,tipo',
                    'pulserasMaleta:id,participante_id,nombre,token,estado,tipo,equipaje_id',
                ])
                ->orderBy('nombres')
                ->limit(20)
                ->get()
                ->each(function (Participante $participante) {
                    $participante->append('subgrupo_operativo');
                    $participante->hijo?->equipajes?->each->setAppends([]);
                    $participante->hijo?->pulserasMaleta?->each(
                        fn (PulseraNfc $pulsera) => $pulsera->equipaje?->setAppends([])
                    );
                });
        }

        $grupoIds = $participantes->pluck('grupo_id')->unique()->values();

        return [
            'open' => $request->boolean('assign'),
            'search' => $search,
            'participantes' => $participantes,
            'subgrupos' => Subgrupo::query()
                ->whereIn('grupo_id', $grupoIds)
                ->activos()
                ->orderBy('nombre')
                ->get(['id', 'grupo_id', 'nombre', 'capacidad_maxima']),
            'pulserasDisponibles' => $search === ''
                ? collect()
                : PulseraNfc::query()
                    ->where('tipo', PulseraNfc::TIPO_ALUMNO)
                    ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
                    ->whereNull('hijo_id')
                    ->whereNull('participante_id')
                    ->whereNull('equipaje_id')
                    ->orderBy('nombre')
                    ->orderBy('id')
                    ->get(['id', 'nombre', 'token']),
            'pulserasMaletaDisponibles' => $search === ''
                ? collect()
                : PulseraNfc::query()
                    ->where('estado', PulseraNfc::ESTADO_DISPONIBLE)
                    ->whereNull('hijo_id')
                    ->whereNull('participante_id')
                    ->whereNull('equipaje_id')
                    ->orderBy('nombre')
                    ->orderBy('id')
                    ->get(['id', 'nombre', 'token', 'tipo']),
        ];
    }
}
