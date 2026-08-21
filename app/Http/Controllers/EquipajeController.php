<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\Hijo;
use App\Models\Equipaje;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Services\WhatsAppService;

class EquipajeController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = auth()->user();
        $selectedHijo = null;
        $equipajesQuery = fn ($query) => $query->orderBy('created_at', 'desc');
        // LocationModal valida fechas del viaje; el mapa de la ficha reutiliza trazabilidad.
        $hijoRelations = [
            'equipajes' => $equipajesQuery,
            'inscripciones.grupo',
        ];

        if ($request->filled('hijo')) {
            $selectedHijo = $this->findManagedHijo($user, $request->hijo);

            if (!$selectedHijo) {
                abort(404, 'Hijo no encontrado o no autorizado');
            }

            $hijos = collect([$selectedHijo->load($hijoRelations)]);
        } else {
            $hijos = $this->hijosGestionablesQuery($user, $request)
                ->with($hijoRelations)
                ->orderBy('nombres')
                ->get();
        }

        return Inertia::render('Equipaje/Index', [
            'hijos' => $hijos,
            'selectedHijo' => $selectedHijo,
            'hijoParam' => $request->hijo,
            'subgrupoParam' => $request->subgrupo,
            'isTc' => $user->isTc(),
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $user = auth()->user();
        $hijos = $user->hijosGestionablesEquipaje()->orderBy('nombres')->get();

        return Inertia::render('Equipaje/Create', [
            'hijos' => $hijos,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        \Log::info('=== EQUIPAJE CONTROLLER STORE METHOD DEBUG ===');
        \Log::info('Request method: ' . $request->method());
        \Log::info('Request URL: ' . $request->fullUrl());
        \Log::info('All request data:', $request->all());
        \Log::info('Files in request:', $request->allFiles());
        \Log::info('Headers:', $request->headers->all());
        
        $user = auth()->user();
        \Log::info('Authenticated user ID: ' . $user->id);

        $hijoId = $request->hijo ?: $request->hijo_id;
        $hijo = $hijoId ? $this->findManagedHijo($user, $hijoId) : null;

        if (!$hijo && $request->filled('hijo_doc_numero')) {
            \Log::info('Processing with legacy hijo_doc_numero from form data: ' . $request->hijo_doc_numero);
            $hijo = $user->hijosGestionablesEquipaje()
                ->where('doc_numero', $request->hijo_doc_numero)
                ->first();
        }

        if (!$hijo) {
            \Log::error('No authorized hijo information provided');
            return back()->withErrors(['hijo' => 'Debe seleccionar un alumno autorizado']);
        }

        $hijoId = $hijo->id;
        \Log::info('Final hijo ID to use: ' . $hijoId);

        // Validación actualizada - ya no necesitamos validar hijo_id porque lo obtenemos del doc_numero
        $validationRules = [
            'tip_maleta' => 'required|string|in:Maleta de 8 kg,Maleta de 23 kg',
            'num_etiqueta' => 'nullable|string|max:100',
            'color' => 'nullable|string|max:50',
            'caracteristicas' => 'nullable|string|max:120',
            'marca' => 'nullable|string|max:100',
            'images' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'images1' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'images2' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'lugar_regis' => 'nullable|string|max:255',
        ];

        \Log::info('Validation rules:', $validationRules);

        try {
            $request->validate($validationRules);
            \Log::info('✅ Validation passed');
        } catch (\Exception $e) {
            \Log::error('❌ Validation failed: ' . $e->getMessage());
            throw $e;
        }

        // Usar el hijoId determinado anteriormente
        $finalHijoId = $hijoId;

        if (!$finalHijoId) {
            \Log::error('❌ No hijo ID could be determined');
            abort(400, 'No se pudo determinar el hijo para el equipaje');
        }

        \Log::info('✅ Hijo verification passed for ID: ' . $finalHijoId);

        // Procesar las imágenes
        $imagePaths = [];
        $imageFields = ['images', 'images1', 'images2'];

        foreach ($imageFields as $field) {
            if ($request->hasFile($field)) {
                \Log::info('Processing image field: ' . $field);
                $image = $request->file($field);
                $filename = time() . '_' . uniqid() . '_' . $field . '.' . $image->getClientOriginalExtension();
                
                // Mover la imagen a public/img/equipaje
                $image->move(public_path('img/equipaje'), $filename);
                $path = 'img/equipaje/' . $filename;
                $imagePaths[$field] = $path;
                \Log::info('Image saved: ' . $path);
            }
        }

        \Log::info('Image paths:', $imagePaths);

        $equipajeData = [
            'hijo_id' => $finalHijoId,
            'tip_maleta' => $request->tip_maleta,
            'num_etiqueta' => $request->num_etiqueta,
            'color' => $request->color,
            'caracteristicas' => $request->caracteristicas,
            'marca' => $request->marca,
            'images' => $imagePaths['images'] ?? null,
            'images1' => $imagePaths['images1'] ?? null,
            'images2' => $imagePaths['images2'] ?? null,
            'lugar_regis' => $request->lugar_regis,
        ];

        \Log::info('Creating equipaje with data:', $equipajeData);

        try {
            $equipaje = Equipaje::create($equipajeData);
            \Log::info('✅ Equipaje created successfully with ID: ' . $equipaje->id);

            // Enviar notificación por WhatsApp
            try {
                $equipajeConHijo = $equipaje->load('hijo.user');

                // Preparar datos para el WhatsApp
                $whatsappData = [
                    'id' => $equipaje->id,
                    'hijo_nombre' => $equipajeConHijo->hijo->nombres,
                    'tip_maleta' => $equipaje->tip_maleta,
                    'color' => $equipaje->color,
                    'marca' => $equipaje->marca,
                    'lugar_regis' => $equipaje->lugar_regis,
                    'caracteristicas' => $equipaje->caracteristicas,
                ];

                // Avisar al padre del alumno (también cuando el TC registra el equipaje)
                $userPhone = $equipajeConHijo->hijo->user?->phone;

                if ($userPhone) {
                    // Limpiar el número de teléfono (eliminar prefijo +51 si existe)
                    $cleanPhone = str_replace(['+51', '+', ' ', '-'], '', $userPhone);
                    if (substr($cleanPhone, 0, 2) === '51') {
                        $cleanPhone = substr($cleanPhone, 2);
                    }

                    \Log::info('Enviando WhatsApp de equipaje', [
                        'phone' => $cleanPhone,
                        'equipaje_id' => $equipaje->id,
                        'hijo_nombre' => $equipajeConHijo->hijo->nombres
                    ]);

                    $whatsappSent = WhatsAppService::enviarNotificacionEquipaje($cleanPhone, $whatsappData);

                    if ($whatsappSent) {
                        \Log::info('✅ WhatsApp de equipaje enviado exitosamente');
                    } else {
                        \Log::warning('⚠️ No se pudo enviar el WhatsApp de equipaje');
                    }
                } else {
                    \Log::warning('⚠️ Usuario sin número de teléfono, no se puede enviar WhatsApp');
                }
            } catch (\Exception $e) {
                \Log::error('❌ Error enviando WhatsApp de equipaje: ' . $e->getMessage());
                // No interrumpir el flujo principal si falla el WhatsApp
            }

        } catch (\Exception $e) {
            \Log::error('❌ Failed to create equipaje: ' . $e->getMessage());
            throw $e;
        }

        \Log::info('=== END EQUIPAJE CONTROLLER DEBUG ===');

        return redirect()
            ->route('equipaje.index', $this->equipajeRedirectParams($request, $hijo->id))
            ->with('success', 'Equipaje agregado correctamente.');
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $this->authorizeEquipaje(auth()->user(), $equipaje);

        return Inertia::render('Equipaje/Show', [
            'equipaje' => $equipaje,
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $user = auth()->user();
        $this->authorizeEquipaje($user, $equipaje);

        $hijos = $user->hijosGestionablesEquipaje()->orderBy('nombres')->get();

        return Inertia::render('Equipaje/Edit', [
            'equipaje' => $equipaje,
            'hijos' => $hijos,
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $user = auth()->user();
        $this->authorizeEquipaje($user, $equipaje);

        $request->validate([
            'hijo_id' => 'sometimes|exists:hijos,id', // Not required for updates
            'tip_maleta' => 'required|string|in:Maleta de 8 kg,Maleta de 23 kg',
            'num_etiqueta' => 'nullable|string|max:100',
            'color' => 'nullable|string|max:50',
            'caracteristicas' => 'nullable|string|max:120',
            'marca' => 'nullable|string|max:100',
            'images' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'images1' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'images2' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'lugar_regis' => 'nullable|string|max:255',
        ]);

        if ($request->filled('hijo_id')) {
            $hijoDestino = $this->findManagedHijo($user, $request->hijo_id);
            abort_unless($hijoDestino, 403);
        }

        // Procesar las imágenes
        $imagePaths = [];
        $imageFields = ['images', 'images1', 'images2'];

        foreach ($imageFields as $field) {
            if ($request->hasFile($field)) {
                // Eliminar imagen anterior si existe
                if ($equipaje->$field && file_exists(public_path($equipaje->$field))) {
                    unlink(public_path($equipaje->$field));
                }

                $image = $request->file($field);
                $filename = time() . '_' . uniqid() . '_' . $field . '.' . $image->getClientOriginalExtension();
                $image->move(public_path('img/equipaje'), $filename);
                $path = 'img/equipaje/' . $filename;
                $imagePaths[$field] = $path;
            } else {
                // Mantener la imagen existente si no se sube una nueva
                $imagePaths[$field] = $equipaje->$field;
            }
        }

        $updateData = [
            'tip_maleta' => $request->tip_maleta,
            'num_etiqueta' => $request->num_etiqueta,
            'color' => $request->color,
            'caracteristicas' => $request->caracteristicas,
            'marca' => $request->marca,
            'images' => $imagePaths['images'],
            'images1' => $imagePaths['images1'],
            'images2' => $imagePaths['images2'],
            'lugar_regis' => $request->lugar_regis,
        ];

        // Solo actualizar hijo_id si se proporciona
        if ($request->has('hijo_id')) {
            $updateData['hijo_id'] = $request->hijo_id;
        }

        $equipaje->update($updateData);

        return redirect()
            ->route('equipaje.index', $this->equipajeRedirectParams($request, $equipaje->hijo_id))
            ->with('success', 'Equipaje actualizado correctamente.');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $this->authorizeEquipaje(auth()->user(), $equipaje);
        $hijoId = $equipaje->hijo_id;

        // Eliminar imágenes asociadas
        $imageFields = ['images', 'images1', 'images2'];
        foreach ($imageFields as $field) {
            if ($equipaje->$field && file_exists(public_path($equipaje->$field))) {
                unlink(public_path($equipaje->$field));
            }
        }

        $equipaje->delete();

        return redirect()
            ->route('equipaje.index', $this->equipajeRedirectParams(request(), $hijoId))
            ->with('success', 'Equipaje eliminado correctamente.');
    }

    /**
     * Display equipajes by hijo DNI (public route for NFC)
     */
    public function showByDni($dni_hijo)
    {
        // Buscar el hijo por DNI
        $hijo = Hijo::where('doc_numero', $dni_hijo)->first();

        if (!$hijo) {
            abort(404, 'Hijo no encontrado');
        }

        // Obtener los equipajes del hijo
        $equipajes = $hijo->equipajes()->orderBy('created_at', 'desc')->get();

        return Inertia::render('Equipaje/PublicShow', [
            'hijo' => $hijo,
            'equipajes' => $equipajes,
        ]);
    }

    /**
     * Export equipajes to PDF
     */
    public function exportPdf(Request $request)
    {
        $user = auth()->user();
        $selectedHijo = null;
        $equipajesQuery = fn ($query) => $query->orderBy('created_at', 'desc');

        if ($request->filled('hijo')) {
            $selectedHijo = $this->findManagedHijo($user, $request->hijo);

            if (!$selectedHijo) {
                abort(404, 'Hijo no encontrado o no autorizado');
            }

            $hijos = collect([$selectedHijo->load(['equipajes' => $equipajesQuery])]);
        } else {
            $hijos = $this->hijosGestionablesQuery($user, $request)
                ->with(['equipajes' => $equipajesQuery])
                ->orderBy('nombres')
                ->get();
        }

        // Generar el PDF
        $pdf = Pdf::loadView('equipaje.pdf', [
            'hijos' => $hijos,
            'selectedHijo' => $selectedHijo,
            'user' => $user,
            'fecha_generacion' => now()->format('d/m/Y H:i')
        ]);

        // Configurar el PDF
        $pdf->setPaper('A4', 'portrait');
        
        // Nombre del archivo
        $filename = 'equipajes_' . ($selectedHijo ? $selectedHijo->doc_numero : 'todos') . '_' . now()->format('Y-m-d_H-i-s') . '.pdf';

        return $pdf->stream($filename);
    }

    private function findManagedHijo(User $user, $hijoId): ?Hijo
    {
        $hijo = Hijo::find($hijoId);

        if (!$hijo || !$user->canManageHijoEquipaje($hijo)) {
            return null;
        }

        return $hijo;
    }

    private function hijosGestionablesQuery(User $user, Request $request)
    {
        $query = $user->hijosGestionablesEquipaje();

        if ($user->isTc() && $request->filled('subgrupo')) {
            $subgrupoId = $request->subgrupo;
            abort_unless(
                $user->subgruposComoTc()->whereKey($subgrupoId)->exists(),
                403
            );

            $query->whereHas(
                'inscripciones',
                fn ($inscripcionQuery) => $inscripcionQuery->where('subgrupo_id', $subgrupoId)
            );
        }

        return $query;
    }

    private function authorizeEquipaje(User $user, Equipaje $equipaje): void
    {
        abort_unless($equipaje->hijo && $user->canManageHijoEquipaje($equipaje->hijo), 403);
    }

    private function equipajeRedirectParams(Request $request, $hijoId = null): array
    {
        $params = [];

        if ($request->filled('hijo')) {
            $params['hijo'] = $request->hijo;
        } elseif ($hijoId) {
            $params['hijo'] = $hijoId;
        }

        if ($request->filled('subgrupo')) {
            $params['subgrupo'] = $request->subgrupo;
        }

        return $params;
    }
}