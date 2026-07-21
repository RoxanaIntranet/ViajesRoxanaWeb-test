<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Pago;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PagoController extends Controller
{
    public function index(Request $request)
    {
        $query = Pago::query()->with([
            'grupo:id,nombre,codigo,activo',
            'creator:id,name',
            'cuotas:id,pago_id,fecha,monto,descripcion,created_at',
        ]);

        if ($request->filled('prioridad') && array_key_exists($request->prioridad, Pago::PRIORIDADES)) {
            $query->wherePrioridad($request->prioridad);
        }

        if ($request->filled('estado') && array_key_exists((int) $request->e        stado, Pago::ESTADOS)) {
            $query->where('estado', (int) $request->estado);
        }

        if ($request->filled('created_by')) {
            $query->where('created_by', $request->created_by);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->search);
            $normalizedSearch = Str::lower($search);

            $query->where(function ($q) use ($search, $normalizedSearch) {
                $q->whereHas('grupo', function ($grupoQuery) use ($search) {
                    $grupoQuery->where('nombre', 'like', "%{$search}%")
                        ->orWhere('codigo', 'like', "%{$search}%");
                })
                    ->orWhere('nombre_proveedor', 'like', "%{$search}%")
                    ->orWhere('tipo_proveedor', 'like', "%{$search}%")
                    ->orWhere('prioridad', 'like', "%{$search}%")
                    ->orWhere('numero_cuota', 'like', "%{$search}%")
                    ->orWhere('moneda', 'like', "%{$search}%")
                    ->orWhere('monto', 'like', "%{$search}%");

                $estado = $this->resolveEstadoFromSearch($normalizedSearch);
                if ($estado !== null) {
                    $q->orWhere('estado', $estado);
                }

                $prioridad = $this->resolvePrioridadFromSearch($normalizedSearch);
                if ($prioridad !== null) {
                    $q->orWhere('prioridad', $prioridad);
                }
            });
        }

        $pagos = $query->orderBy('created_at', 'desc')
            ->paginate(10)
            ->withQueryString();

        $this->syncPrioridades($pagos->getCollection());

        return Inertia::render('Pagos/Index', [
            'pagos' => $pagos,
            'filters' => $request->only(['search', 'prioridad', 'estado', 'created_by']),
            'grupos' => $this->getGruposForForm(),
            'creators' => $this->getCreatorsForFilter(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $validated = $this->normalizePayload($validated);
        $validated['created_by'] = Auth::id();

        Pago::create($validated);

        return Redirect::route('pagos.index')
            ->with('success', 'Pago creado exitosamente.');
    }

    public function update(Request $request, Pago $pago)
    {
        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $validated = $this->normalizePayload($validated);
        $validated['updated_by'] = Auth::id();

        $pago->update($validated);

        return Redirect::route('pagos.index')
            ->with('success', 'Pago actualizado exitosamente.');
    }

    public function destroy(Pago $pago)
    {
        $pago->delete();

        return Redirect::route('pagos.index')
            ->with('success', 'Pago eliminado exitosamente.');
    }

    private function rules(): array
    {
        return [
            'grupo_id' => ['required', 'integer', 'exists:grupos,id'],
            'tipo_proveedor' => ['required', 'string', Rule::in(array_keys(Pago::TIPOS_PROVEEDOR))],
            'nombre_proveedor' => ['required', 'string', 'max:255'],
            'numero_cuota' => ['required', 'integer', 'min:1'],
            'estado' => ['required', 'integer', Rule::in(array_keys(Pago::ESTADOS))],
            'monto' => ['required', 'numeric', 'min:0'],
            'moneda' => ['required', 'string', 'max:10'],
            'fecha_vencimiento' => ['required', 'date'],
            'observaciones' => ['nullable', 'string'],
        ];
    }

    private function validationMessages(): array
    {
        return [
            'grupo_id.required' => 'El grupo es obligatorio.',
            'grupo_id.exists' => 'El grupo seleccionado no es válido.',
            'tipo_proveedor.required' => 'El tipo de proveedor es obligatorio.',
            'tipo_proveedor.in' => 'El tipo de proveedor seleccionado no es válido.',
            'nombre_proveedor.required' => 'El nombre del proveedor es obligatorio.',
            'nombre_proveedor.max' => 'El nombre del proveedor no puede tener más de 255 caracteres.',
            'numero_cuota.required' => 'El número de cuota es obligatorio.',
            'numero_cuota.integer' => 'El número de cuota debe ser un número entero.',
            'numero_cuota.min' => 'El número de cuota debe ser mayor a 0.',
            'estado.required' => 'El estado es obligatorio.',
            'estado.in' => 'El estado seleccionado no es válido.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser numérico.',
            'monto.min' => 'El monto no puede ser negativo.',
            'moneda.required' => 'La moneda es obligatoria.',
            'moneda.max' => 'La moneda no puede tener más de 10 caracteres.',
            'fecha_vencimiento.required' => 'La fecha de vencimiento es obligatoria.',
            'fecha_vencimiento.date' => 'La fecha de vencimiento no es válida.',
            'observaciones.string' => 'Las observaciones deben ser texto válido.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'grupo_id' => 'grupo',
            'tipo_proveedor' => 'tipo de proveedor',
            'nombre_proveedor' => 'nombre del proveedor',
            'numero_cuota' => 'número de cuota',
            'estado' => 'estado',
            'monto' => 'monto',
            'moneda' => 'moneda',
            'fecha_vencimiento' => 'fecha de vencimiento',
            'observaciones' => 'observaciones',
        ];
    }

    private function normalizePayload(array $validated): array
    {
        $validated['nombre_proveedor'] = trim($validated['nombre_proveedor']);
        $validated['moneda'] = strtoupper(trim($validated['moneda']));
        $validated['observaciones'] = isset($validated['observaciones'])
            ? trim((string) $validated['observaciones']) ?: null
            : null;
        $validated['prioridad'] = Pago::calcularPrioridad($validated['fecha_vencimiento']);

        return $validated;
    }

    private function syncPrioridades($pagos): void
    {
        foreach ($pagos as $pago) {
            $prioridad = Pago::calcularPrioridad($pago->fecha_vencimiento);

            if ($pago->prioridad === $prioridad) {
                continue;
            }

            $pago->update(['prioridad' => $prioridad]);
            $pago->prioridad = $prioridad;
        }
    }

    private function getGruposForForm()
    {
        return Grupo::query()
            ->with('paquete:id,nombre')
            ->orderByDesc('activo')
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'activo', 'paquete_id']);
    }

    private function getCreatorsForFilter()
    {
        $creatorIds = Pago::query()
            ->whereNotNull('created_by')
            ->distinct()
            ->pluck('created_by');

        return User::query()
            ->whereIn('id', $creatorIds)
            ->orderBy('name')
            ->get(['id', 'name']);
    }

    private function resolveEstadoFromSearch(string $search): ?int
    {
        return match (true) {
            str_contains($search, 'no pag') || str_contains($search, 'pendiente') => Pago::ESTADO_NO_PAGADO,
            str_contains($search, 'pagad') => Pago::ESTADO_PAGADO,
            default => null,
        };
    }

    private function resolvePrioridadFromSearch(string $search): ?string
    {
        return match (true) {
            str_contains($search, 'alta') => Pago::PRIORIDAD_ALTA,
            str_contains($search, 'media') => Pago::PRIORIDAD_MEDIA,
            str_contains($search, 'baja') => Pago::PRIORIDAD_BAJA,
            default => null,
        };
    }
}
