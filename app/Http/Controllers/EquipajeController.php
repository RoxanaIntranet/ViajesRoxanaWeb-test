<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraMaleta;
use App\Jobs\SendFichasCompletasEmailJob;
use App\Jobs\SendFichasCompletasWhatsAppJob;
use App\Models\Grupo;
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
    private const IMAGE_FIELDS = ['images', 'images1', 'images2', 'comprobante'];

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
        $this->adjuntarOpcionesEquipaje($hijos);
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
        if ($request->has('maletas')) {
            return $this->storeFamilyLuggage($request, $assignPulseraMaleta);
        }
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

        if ($hijo->equipajes()->where('tip_maleta', $request->tip_maleta)->exists()) {
            throw \Illuminate\Validation\ValidationException::withMessages(['tip_maleta' => 'Ya tiene una maleta de este tipo registrada.']);
        }

        $pesoKg = $this->pesoPermitido($hijo, (int) $request->tip_maleta);

        $imagePaths = [];

        foreach (self::IMAGE_FIELDS as $field) {
            if ($request->hasFile($field)) {
                $imagePaths[$field] = $this->imageStorage->store($request->file($field), self::IMAGE_DIR);
            }
        }

        $equipajeData = [
            'tiene_comprobante' => $request->input('tiene_comprobante') === 'si',
            'comprobante' => $request->input('tiene_comprobante') === 'si' ? ($imagePaths['comprobante'] ?? null) : null,
            'estado_maleta' => $request->input('estado_maleta'),
            'conformidad_at' => $request->boolean('conformidad') ? now() : null,
            'hijo_id' => $hijo->id,
            'tip_maleta' => $request->tip_maleta,
            'peso_kg' => $pesoKg,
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
                'peso_kg' => $equipaje->peso_kg,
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

        if (Equipaje::where('hijo_id', $request->input('hijo_id', $equipaje->hijo_id))
            ->where('tip_maleta', $request->tip_maleta)->where('id', '!=', $equipaje->id)->exists()) {
            throw \Illuminate\Validation\ValidationException::withMessages(['tip_maleta' => 'Ya tiene una maleta de este tipo registrada.']);
        }

        $hijoEquipaje = $request->filled('hijo_id') ? $hijoDestino : $equipaje->hijo;
        $rol = (int) $request->tip_maleta;
        // El mismo rol conserva los kilos con los que se registró, aunque el grupo ya no ofrezca ese tipo.
        $pesoGuardado = $rol === (int) $equipaje->tip_maleta && $equipaje->peso_kg !== null
            ? (int) $equipaje->peso_kg
            : $this->pesoPermitido($hijoEquipaje, $rol);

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
            'resumen_confirmado_at' => null,
            'tiene_comprobante' => $request->input('tiene_comprobante', $equipaje->tiene_comprobante ? 'si' : 'no') === 'si',
            'comprobante' => $request->input('tiene_comprobante', $equipaje->tiene_comprobante ? 'si' : 'no') === 'si' ? $imagePaths['comprobante'] : null,
            'estado_maleta' => $request->input('estado_maleta', $equipaje->estado_maleta),
            'conformidad_at' => $request->boolean('conformidad') ? now() : $equipaje->conformidad_at,
            'tip_maleta' => $request->tip_maleta,
            'peso_kg' => $pesoGuardado,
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

        // La consulta es pública. Solo se envían los campos que pinta PublicShow.
        $hijo->setVisible(['nombres', 'doc_numero']);
        $equipajes->each(function (Equipaje $equipaje) {
            $equipaje->setAppends(['images_url', 'images1_url', 'images2_url']);
            $equipaje->setVisible([
                'id', 'tip_maleta', 'color', 'marca', 'num_etiqueta', 'peso',
                'lugar_regis', 'caracteristicas', 'created_at', 'updated_at',
                'images', 'images1', 'images2',
                'images_url', 'images1_url', 'images2_url',
            ]);
        });

        return Inertia::render('Equipaje/PublicShow', [
            'hijo' => $hijo,
            'equipajes' => $equipajes,
        ]);
    }

    /**
     * Export equipajes to PDF
     */
    public function confirmar(Request $request, Equipaje $equipaje)
    {
        $this->authorizeEquipaje(auth()->user(), $equipaje);
        $equipaje->update(['resumen_confirmado_at' => now()]);
        return back()->with('success', 'Información confirmada.');
    }

    public function exportPdf(Request $request)
    {
        $user = auth()->user();
        [$hijos, $selectedHijo] = $this->loadHijosEquipaje($user, $request);

        if ($request->boolean('resumen')) {
            abort_unless($selectedHijo && $selectedHijo->equipajes->isNotEmpty()
                && $selectedHijo->equipajes->every(fn ($bag) => $bag->resumen_confirmado_at !== null),
                403, 'Confirme la información de todas las maletas antes de exportar.');
        }

        if ($request->filled('equipaje_id')) {
            $equipaje = Equipaje::findOrFail($request->integer('equipaje_id'));
            $this->authorizeEquipaje($user, $equipaje);
            abort_unless($equipaje->resumen_confirmado_at, 403, 'Confirme la información de la maleta antes de exportar.');
            $hijos = $hijos->filter(fn ($hijo) => $hijo->id === $equipaje->hijo_id);
            foreach ($hijos as $hijo) {
                $hijo->setRelation('equipajes', $hijo->equipajes->where('id', $equipaje->id)->values());
            }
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

    public function exportSeguimiento(Request $request)
    {
        $request->validate(['hijo' => 'required|integer']);
        [$hijos, $selectedHijo] = $this->loadHijosEquipaje(auth()->user(), $request);
        if ($selectedHijo) {
            $selectedHijo->setRelation('equipajes', $selectedHijo->equipajes->where('tip_maleta', Equipaje::TIPO_BODEGA)->values());
        }
        abort_unless($selectedHijo && $selectedHijo->equipajes->isNotEmpty(), 404);
        $tracking = app(\App\Services\TripTrackingService::class);
        $enrollment = $tracking->enrollment($selectedHijo);
        abort_unless($enrollment?->grupo?->fecha_inicio, 403, 'El reporte estará disponible cuando se confirmen las fechas del viaje.');
        $firstDayFinished = \Carbon\Carbon::parse($enrollment->grupo->fecha_inicio, 'America/Lima')->endOfDay();
        abort_unless(now('America/Lima')->greaterThan($firstDayFinished), 403, 'El reporte estará disponible al terminar el primer día del viaje.');
        $points = $tracking->checkpoints($selectedHijo, $enrollment->grupo_id, 'luggage');
        return Pdf::loadView('equipaje.seguimiento-pdf', ['hijo' => $selectedHijo, 'points' => $points, 'group' => $enrollment->grupo])
            ->setPaper('a4')->download('seguimiento-equipaje-'.$selectedHijo->id.'.pdf');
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
    private function storeFamilyLuggage(Request $request, AssignPulseraMaleta $assignPulseraMaleta)
    {
        $request->validate([
            'hijo_id' => 'required|integer',
            'conformidad' => 'accepted',
            'maletas' => 'required|array|min:1|max:2',
            'maletas.*.tip_maleta' => 'required|integer|distinct|in:'.Equipaje::TIPO_CABINA.','.Equipaje::TIPO_BODEGA,
            'maletas.*.caracteristicas' => 'required|string|min:20|max:500',
            'maletas.*.estado_maleta' => 'required|in:sin_danos,con_danos',
            'maletas.*.images' => 'required|image|mimes:jpeg,png,jpg,webp|max:2048',
            'maletas.*.tiene_comprobante' => 'required|in:si,no',
            'maletas.*.comprobante' => 'required_if:maletas.*.tiene_comprobante,si|nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
        ], [
            'conformidad.accepted' => 'Confirme los datos de su equipaje para guardar.',
            'maletas.*.caracteristicas.min' => 'Describa las características de la maleta para reconocerla (mínimo 20 caracteres).',
            'maletas.*.estado_maleta.required' => 'Seleccione el estado de esta maleta.',
            'maletas.*.images.required' => 'Agregue una foto de esta maleta.',
            'maletas.*.tiene_comprobante.required' => 'Indique si tiene comprobante de compra.',
            'maletas.*.comprobante.required_if' => 'Suba una imagen o tome una foto del comprobante.',
        ]);
        $hijo = $this->findManagedHijo(auth()->user(), $request->hijo_id);
        abort_unless($hijo, 403);
        $paths = [];
        $seRegistroElPrimerEquipaje = false;
        try {
            DB::transaction(function () use ($request, $hijo, $assignPulseraMaleta, &$paths, &$seRegistroElPrimerEquipaje) {
                // Serializar registros del mismo estudiante para impedir duplicados.
                Hijo::whereKey($hijo->id)->lockForUpdate()->firstOrFail();
                $seRegistroElPrimerEquipaje = ! $hijo->equipajes()->exists();
                $created = [];
                foreach ($request->input('maletas') as $index => $bag) {
                    if ($hijo->equipajes()->where('tip_maleta', $bag['tip_maleta'])->exists()) {
                        throw \Illuminate\Validation\ValidationException::withMessages([
                            "maletas.$index.tip_maleta" => 'Ya registró una maleta de este tipo. Actualice la página para revisar su equipaje.',
                        ]);
                    }
                    $pesoKg = $this->pesoPermitido($hijo, (int) $bag['tip_maleta'], $index);
                    $photo = $this->imageStorage->store($request->file("maletas.$index.images"), self::IMAGE_DIR);
                    $paths[] = $photo;
                    $receipt = null;
                    if ($bag['tiene_comprobante'] === 'si') {
                        $receipt = $this->imageStorage->store($request->file("maletas.$index.comprobante"), self::IMAGE_DIR);
                        $paths[] = $receipt;
                    }
                    $equipaje = Equipaje::create([
                        'hijo_id' => $hijo->id,
                        'tip_maleta' => $bag['tip_maleta'],
                        'peso_kg' => $pesoKg,
                        'caracteristicas' => $bag['caracteristicas'],
                        'estado_maleta' => $bag['estado_maleta'],
                        'images' => $photo,
                        'tiene_comprobante' => $bag['tiene_comprobante'] === 'si',
                        'comprobante' => $receipt,
                        'conformidad_at' => now(),
                    ]);
                    $created[] = $equipaje;
                }
                foreach ($created as $equipaje) {
                    $assignPulseraMaleta->linkUniquePendingTag($equipaje);
                }
            });
        } catch (Throwable $error) {
            foreach ($paths as $path) {
                $this->imageStorage->delete($path);
            }
            throw $error;
        }
        if ($seRegistroElPrimerEquipaje) {
            $this->notificarFichasCompletasSiCorresponde($hijo);
        }

        return redirect()->route('equipaje.index', $this->equipajeRedirectParams($request, $hijo->id))
            ->with('success', 'Equipaje registrado correctamente.');
    }

    /**
     * El aviso final debe esperar las fichas y el equipaje requerido.
     * Esta es la última acción en el flujo cuando las fichas ya estaban completas.
     */
    private function notificarFichasCompletasSiCorresponde(Hijo $hijo): void
    {
        $hijo = $hijo->fresh([
            'user:id,email,phone',
            'inscripciones.grupo:id,ver_fichas,tipo_viaje',
            'saludFicha:id,hijo_id,porcentaje_salud',
            'nutricionFicha:id,hijo_id,porcentaje_nutricion',
        ]);
        if (! $hijo) {
            return;
        }

        $grupo = $hijo->inscripciones->sortByDesc('id')->first()?->grupo;
        $fichasListas = (int) $hijo->porcentaje_perfil === 100
            && ($grupo?->ver_fichas ?? false)
            && (int) ($hijo->saludFicha?->porcentaje_salud ?? 0) === 100
            && (int) ($hijo->nutricionFicha?->porcentaje_nutricion ?? 0) === 100;
        $requiereEquipaje = (int) ($grupo?->tipo_viaje ?? 0) !== Grupo::TIPO_VIAJE_FULL_DAY;

        // Full Day no requiere equipaje y ya notifica al completar las fichas.
        if (! $requiereEquipaje || ! $fichasListas || ! $hijo->equipajes()->exists()) {
            return;
        }

        if (! empty($hijo->user?->email)) {
            SendFichasCompletasEmailJob::dispatch($hijo);
        }
        if (! empty($hijo->user?->phone)) {
            SendFichasCompletasWhatsAppJob::dispatch($hijo);
        }
    }

    private function maletaRules(bool $imagesRequired, bool $allImagesRequired = false, bool $descriptionRequired = false): array
    {
        $mainImageRule = ($imagesRequired ? 'required' : 'nullable')
            . '|image|mimes:jpeg,png,jpg,gif,webp|max:2048';
        $additionalImageRule = ($imagesRequired && $allImagesRequired ? 'required' : 'nullable')
            . '|image|mimes:jpeg,png,jpg,gif,webp|max:2048';

        return [
            'tip_maleta' => 'required|integer|in:'.Equipaje::TIPO_CABINA.','.Equipaje::TIPO_BODEGA,
            'num_etiqueta' => 'nullable|string|max:100',
            'color' => 'nullable|string|max:50',
            'caracteristicas' => ($descriptionRequired ? 'required|string|min:20' : 'nullable|string').'|max:500',
            'marca' => 'nullable|string|max:100',
            'tiene_comprobante' => 'nullable|in:si,no',
            'comprobante' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
            'estado_maleta' => ($descriptionRequired ? 'required' : 'nullable').'|in:sin_danos,con_danos',
            'conformidad' => $descriptionRequired ? 'accepted' : 'nullable|boolean',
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
            'estado_maleta.required' => 'Seleccione el estado actual de la maleta.',
            'conformidad.accepted' => 'Confirme la declaración sobre su maleta.',
            'tip_maleta.in' => 'Elige una maleta que este grupo tenga configurada.',
            'images.required' => 'Falta la foto de frente de la maleta.',
            'images1.required' => 'Falta la foto del lado de la maleta.',
            'images2.required' => 'Falta la foto del cierre o candado.',
            'images.image' => 'La foto de frente debe ser una imagen (jpg o png).',
            'images1.image' => 'La foto del lado debe ser una imagen (jpg o png).',
            'images2.image' => 'La foto del cierre debe ser una imagen (jpg o png).',
            'images.max' => 'La foto de frente es muy pesada. Tómalas de nuevo.',
            'images1.max' => 'La foto del lado es muy pesada. Tómalas de nuevo.',
            'images2.max' => 'La foto del cierre es muy pesada. Tómalas de nuevo.',
            'caracteristicas.required' => 'Describa el color, tamaño y características distintivas de la maleta.',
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

    /**
     * El formulario familiar lee estos kilos. Cada hijo usa el grupo de su inscripción más reciente.
     */
    private function adjuntarOpcionesEquipaje($hijos): void
    {
        $hijos->each(function (Hijo $hijo) {
            $grupo = $hijo->relationLoaded('inscripciones')
                ? $hijo->inscripciones->sortByDesc('id')->first()?->grupo
                : null;

            $hijo->setAttribute('equipaje_opciones', Grupo::opcionesPara($grupo));
        });
    }

    /**
     * Copia el kilo configurado en el grupo. Si el rol no está ofrecido, la maleta no se guarda.
     */
    private function pesoPermitido(Hijo $hijo, int $rol, ?int $indiceMaleta = null): int
    {
        $grupo = $this->grupoDeEquipaje($hijo);
        $peso = $grupo?->pesoDeRol($rol);
        if ($peso === null && $grupo === null) {
            $peso = match ($rol) {
                Equipaje::TIPO_CABINA => Grupo::KG_CABINA_DEFECTO,
                Equipaje::TIPO_BODEGA => Grupo::KG_BODEGA_DEFECTO,
                default => null,
            };
        }

        if ($peso === null) {
            $campo = $indiceMaleta === null ? 'tip_maleta' : "maletas.$indiceMaleta.tip_maleta";
            throw \Illuminate\Validation\ValidationException::withMessages([
                $campo => 'Este grupo no incluye esa maleta.',
            ]);
        }

        return $peso;
    }

    private function grupoDeEquipaje(Hijo $hijo): ?Grupo
    {
        if ($hijo->relationLoaded('inscripciones')) {
            return $hijo->inscripciones->sortByDesc('id')->first()?->grupo;
        }

        return $hijo->inscripciones()->with('grupo')->latest('id')->first()?->grupo;
    }
}
