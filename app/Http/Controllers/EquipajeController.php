<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraMaleta;
use App\Services\ImageStorageService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use App\Models\Hijo;
use App\Models\Equipaje;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Services\WhatsAppService;
use Throwable;

class EquipajeController extends Controller
{
    private const IMAGE_DIR = 'equipajes';
    private const IMAGE_FIELDS = ['images', 'images1', 'images2'];

    public function __construct(private ImageStorageService $imageStorage)
    {
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = auth()->user();
        // LocationModal valida fechas del viaje; el mapa de la ficha reutiliza trazabilidad.
        [$hijos, $selectedHijo] = $this->loadHijosEquipaje($user, $request, ['inscripciones.grupo']);
        $hijoParam = $request->hijo ?: $request->route('hijo');

        return Inertia::render('Equipaje/Index', [
            'hijos' => $hijos,
            'selectedHijo' => $selectedHijo,
            'hijoParam' => $hijoParam,
            'subgrupoParam' => $request->subgrupo,
            'isTc' => $user->isTc(),
        ]);
    }

    /**
     * Show the form for creating a new resource.
     * La UI real está en Index (modal/formulario); estas páginas Inertia no existen.
     */
    public function create(Request $request)
    {
        return redirect()->route('equipaje.index', $this->equipajeRedirectParams($request));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request, AssignPulseraMaleta $assignPulseraMaleta)
    {
        $user = auth()->user();

        $hijoId = $request->hijo ?: $request->hijo_id ?: $request->route('hijo');
        $hijo = $hijoId ? $this->findManagedHijo($user, $hijoId) : null;

        if (!$hijo && $request->filled('hijo_doc_numero')) {
            $hijo = $user->hijosGestionablesEquipaje()
                ->where('doc_numero', $request->hijo_doc_numero)
                ->first();
        }

        if (!$hijo) {
            return back()->withErrors([
                'hijo_id' => 'Elige a qué hijo pertenece esta maleta.',
            ]);
        }

        $request->validate($this->maletaRules(true, $user->isTc(), ! $user->isTc()), $this->maletaMessages());

        $imagePaths = [];

        foreach (self::IMAGE_FIELDS as $field) {
            if ($request->hasFile($field)) {
                $imagePaths[$field] = $this->imageStorage->store($request->file($field), self::IMAGE_DIR);
            }
        }

        $equipajeData = [
            'hijo_id' => $hijo->id,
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

        try {
            $equipaje = DB::transaction(function () use ($equipajeData, $assignPulseraMaleta) {
                $equipaje = Equipaje::create($equipajeData);
                $assignPulseraMaleta->linkUniquePendingTag($equipaje);

                return $equipaje;
            });
        } catch (Throwable $e) {
            foreach ($imagePaths as $path) {
                $this->imageStorage->delete($path);
            }

            throw $e;
        }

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

                WhatsAppService::enviarNotificacionEquipaje($cleanPhone, $whatsappData);
            }
        } catch (\Exception $e) {
            \Log::error('Error enviando WhatsApp de equipaje: ' . $e->getMessage());
            // No interrumpir el flujo principal si falla el WhatsApp
        }

        return redirect()
            ->route('equipaje.index', $this->equipajeRedirectParams($request, $hijo->id))
            ->with('success', 'Equipaje agregado correctamente.');
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $this->authorizeEquipaje(auth()->user(), $equipaje);

        return redirect()->route('equipaje.index', $this->equipajeRedirectParams($request, $equipaje->hijo_id));
    }

    /**
     * Show the form for editing the specified resource.
     * La edición ocurre en el modal de Index; Equipaje/Edit no existe.
     */
    public function edit(Request $request, string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $this->authorizeEquipaje(auth()->user(), $equipaje);

        return redirect()->route('equipaje.index', $this->equipajeRedirectParams($request, $equipaje->hijo_id));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $equipaje = Equipaje::with('hijo')->findOrFail($id);
        $user = auth()->user();
        $this->authorizeEquipaje($user, $equipaje);

        $request->validate(
            array_merge(
                ['hijo_id' => 'sometimes|exists:hijos,id'],
                $this->maletaRules(false, false, ! $user->isTc())
            ),
            $this->maletaMessages()
        );

        if ($request->filled('hijo_id')) {
            $hijoDestino = $this->findManagedHijo($user, $request->hijo_id);
            abort_unless($hijoDestino, 403);
        }

        // Procesar las imágenes
        $imagePaths = [];
        $previousImagePaths = [];

        foreach (self::IMAGE_FIELDS as $field) {
            if ($request->hasFile($field)) {
                $imagePaths[$field] = $this->imageStorage->store($request->file($field), self::IMAGE_DIR);
                $previousImagePaths[$field] = $equipaje->$field;
            } else {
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

        try {
            $equipaje->update($updateData);
        } catch (Throwable $e) {
            foreach ($previousImagePaths as $field => $path) {
                $this->imageStorage->delete($imagePaths[$field] ?? null);
            }

            throw $e;
        }

        foreach ($previousImagePaths as $path) {
            $this->imageStorage->delete($path);
        }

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
        foreach (self::IMAGE_FIELDS as $field) {
            $this->imageStorage->delete($equipaje->$field);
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
        [$hijos, $selectedHijo] = $this->loadHijosEquipaje($user, $request);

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

    /**
     * Lista de hijos/equipajes autorizados. $extraRelations se carga además de equipajes.
     */
    private function loadHijosEquipaje(User $user, Request $request, array $extraRelations = []): array
    {
        $selectedHijo = null;
        $equipajesQuery = fn ($query) => $query->orderBy('created_at', 'desc');
        $hijoRelations = array_merge(['equipajes' => $equipajesQuery], $extraRelations);
        $hijoId = $request->hijo ?: $request->route('hijo');

        if ($hijoId) {
            $selectedHijo = $this->findManagedHijo($user, $hijoId);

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

        return [$hijos, $selectedHijo];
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

    /**
     * El front comprime a ~280 KB; 2048 KB queda como tope de seguridad por archivo.
     */
    private function maletaRules(bool $imagesRequired, bool $allImagesRequired = false, bool $descriptionRequired = false): array
    {
        $mainImageRule = ($imagesRequired ? 'required' : 'nullable')
            . '|image|mimes:jpeg,png,jpg,gif,webp|max:2048';
        $additionalImageRule = ($imagesRequired && $allImagesRequired ? 'required' : 'nullable')
            . '|image|mimes:jpeg,png,jpg,gif,webp|max:2048';

        return [
            'tip_maleta' => 'required|string|in:Maleta de 8 kg,Maleta de 23 kg',
            'num_etiqueta' => 'nullable|string|max:100',
            'color' => 'nullable|string|max:50',
            'caracteristicas' => ($descriptionRequired ? 'required|string|min:20' : 'nullable|string').'|max:500',
            'marca' => 'nullable|string|max:100',
            'images' => $mainImageRule,
            'images1' => $additionalImageRule,
            'images2' => $additionalImageRule,
            'lugar_regis' => 'nullable|string|max:255',
        ];
    }

    private function maletaMessages(): array
    {
        return [
            'tip_maleta.required' => 'Elige si la maleta es de mano o grande.',
            'tip_maleta.in' => 'Elige si la maleta es de mano (8 kg) o grande (23 kg).',
            'images.required' => 'Falta la foto de frente de la maleta.',
            'images1.required' => 'Falta la foto del lado de la maleta.',
            'images2.required' => 'Falta la foto del cierre o candado.',
            'images.image' => 'La foto de frente debe ser una imagen (jpg o png).',
            'images1.image' => 'La foto del lado debe ser una imagen (jpg o png).',
            'images2.image' => 'La foto del cierre debe ser una imagen (jpg o png).',
            'images.max' => 'La foto de frente es muy pesada. Tómalas de nuevo.',
            'images1.max' => 'La foto del lado es muy pesada. Tómalas de nuevo.',
            'images2.max' => 'La foto del cierre es muy pesada. Tómalas de nuevo.',
            'caracteristicas.required' => 'Describa los artículos y cómo reconocer la maleta.',
            'caracteristicas.min' => 'Agregue más detalles para evitar confusiones (mínimo 20 caracteres).',
            'caracteristicas.max' => 'La descripción no puede pasar de 500 caracteres.',
        ];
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
