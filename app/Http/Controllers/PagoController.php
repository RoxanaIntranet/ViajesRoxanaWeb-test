<?php

namespace App\Http\Controllers;

use App\Models\Grupo;
use App\Models\Pago;
use App\Models\Proveedor;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\File;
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
            'proveedor:id,nombre,tipo',
            'creator:id,name',
            'usuarioAsignado:id,name',
            'cuotas:id,pago_id,fecha,monto,descripcion,created_at',
        ]);

        if ($request->filled('prioridad') && array_key_exists($request->prioridad, Pago::PRIORIDADES)) {
            $query->wherePrioridad($request->prioridad);
        }

        if ($request->filled('estado') && array_key_exists((int) $request->estado, Pago::ESTADOS)) {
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
                    ->orWhereHas('proveedor', function ($proveedorQuery) use ($search) {
                        $proveedorQuery->where('nombre', 'like', "%{$search}%")
                            ->orWhere('tipo', 'like', "%{$search}%");
                    })
                    ->orWhere('nombre_banco', 'like', "%{$search}%")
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
            'proveedores' => $this->getProveedoresForForm(),
            'usuariosAsignables' => $this->getUsuariosAsignablesForForm(),
            'creators' => $this->getCreatorsForFilter(),
        ]);
    }

    public function store(Request $request)
    {
        $this->prepareRequest($request);

        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $validated = $this->normalizePayload($validated);
        $validated['created_by'] = Auth::id();
        $validated['voucher_path'] = $this->storeVoucherFile($request);

        Pago::create($validated);

        return Redirect::route('pagos.index')
            ->with('success', 'Pago creado exitosamente.');
    }

    public function update(Request $request, Pago $pago)
    {
        $this->prepareRequest($request);

        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $validated = $this->normalizePayload($validated);
        $validated['updated_by'] = Auth::id();

        if ($request->hasFile('voucher')) {
            $this->deleteVoucherFile($pago->voucher_path);
            $validated['voucher_path'] = $this->storeVoucherFile($request);
        }

        $pago->update($validated);

        return Redirect::route('pagos.index')
            ->with('success', 'Pago actualizado exitosamente.');
    }

    public function destroy(Pago $pago)
    {
        $this->deleteVoucherFile($pago->voucher_path);
        $pago->delete();

        return Redirect::route('pagos.index')
            ->with('success', 'Pago eliminado exitosamente.');
    }

    private function prepareRequest(Request $request): void
    {
        $request->merge([
            'usuario_asignado_id' => $request->filled('usuario_asignado_id')
                ? $request->input('usuario_asignado_id')
                : null,
        ]);
    }

    private function rules(): array
    {
        return [
            'grupo_id' => ['required', 'integer', 'exists:grupos,id'],
            'proveedor_id' => ['required', 'integer', 'exists:proveedores,id'],
            'usuario_asignado_id' => ['nullable', 'integer', 'exists:users,id'],
            'numero_cuota' => ['required', 'integer', 'min:1'],
            'estado' => ['required', 'integer', Rule::in(array_keys(Pago::ESTADOS))],
            'monto' => ['required', 'numeric', 'min:0'],
            'moneda' => ['required', 'string', 'max:10'],
            'fecha_vencimiento' => ['required', 'date'],
            'observaciones' => ['nullable', 'string'],
            'nombre_banco' => ['nullable', 'string', 'max:255'],
            'voucher' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ];
    }

    private function validationMessages(): array
    {
        return [
            'grupo_id.required' => 'El grupo es obligatorio.',
            'grupo_id.exists' => 'El grupo seleccionado no es válido.',
            'proveedor_id.required' => 'El proveedor es obligatorio.',
            'proveedor_id.exists' => 'El proveedor seleccionado no es válido.',
            'usuario_asignado_id.exists' => 'El usuario asignado no es válido.',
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
            'nombre_banco.max' => 'El nombre del banco no puede tener más de 255 caracteres.',
            'voucher.file' => 'El voucher debe ser un archivo válido.',
            'voucher.mimes' => 'El voucher debe ser JPG, PNG o PDF.',
            'voucher.max' => 'El voucher no puede superar 5 MB.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'grupo_id' => 'grupo',
            'proveedor_id' => 'proveedor',
            'usuario_asignado_id' => 'usuario asignado',
            'numero_cuota' => 'número de cuota',
            'estado' => 'estado',
            'monto' => 'monto',
            'moneda' => 'moneda',
            'fecha_vencimiento' => 'fecha de vencimiento',
            'observaciones' => 'observaciones',
            'nombre_banco' => 'nombre del banco',
            'voucher' => 'voucher',
        ];
    }

    private function normalizePayload(array $validated): array
    {
        $validated['moneda'] = strtoupper(trim($validated['moneda']));
        $validated['observaciones'] = isset($validated['observaciones'])
            ? trim((string) $validated['observaciones']) ?: null
            : null;
        $validated['nombre_banco'] = isset($validated['nombre_banco'])
            ? trim((string) $validated['nombre_banco']) ?: null
            : null;
        $validated['usuario_asignado_id'] = !empty($validated['usuario_asignado_id'])
            ? (int) $validated['usuario_asignado_id']
            : null;
        $validated['prioridad'] = Pago::calcularPrioridad($validated['fecha_vencimiento']);

        unset($validated['voucher']);

        return $validated;
    }

    private function storeVoucherFile(Request $request): ?string
    {
        if (!$request->hasFile('voucher')) {
            return null;
        }

        $directory = public_path('img/pagos/vouchers');
        if (!File::isDirectory($directory)) {
            File::makeDirectory($directory, 0755, true);
        }

        $file = $request->file('voucher');
        $filename = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
        $file->move($directory, $filename);

        return 'img/pagos/vouchers/' . $filename;
    }

    private function deleteVoucherFile(?string $path): void
    {
        if (!$path) {
            return;
        }

        $fullPath = public_path($path);
        if (File::isFile($fullPath)) {
            File::delete($fullPath);
        }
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

    private function getProveedoresForForm()
    {
        return Proveedor::query()
            ->activos()
            ->orderBy('nombre')
            ->get(['id', 'nombre', 'tipo']);
    }

    private function getUsuariosAsignablesForForm()
    {
        return User::query()
            ->where('is_admin', true)
            ->orderBy('name')
            ->get(['id', 'name']);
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
