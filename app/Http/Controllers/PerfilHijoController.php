<?php

namespace App\Http\Controllers;

use App\Models\ContactoEmergencia;
use App\Models\Hijo;
use App\Models\SaludFicha;
use App\Models\NutricionFicha;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;

class PerfilHijoController extends Controller
{
    public function show(Hijo $hijo)
    {
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para ver este perfil.');
        }

        $hijo->load([
            'contactosEmergencia',
            'user:id,name,phone,parentesco',
            'inscripciones.grupo:id,nombre,ver_fichas',
        ]);

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();
        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return Inertia::render('PerfilHijo', [
            'hijo' => $this->hijoParaVista($hijo),
            'saludFicha' => $saludFicha,
            'nutricionFicha' => $nutricionFicha,
        ]);
    }

    public function update(Request $request, Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para actualizar este perfil.');
        }

        $request->validate([
            'genero' => 'nullable|string|in:masculino,femenino,otro',
            'pais_origen' => 'nullable|string|max:100',
            'celular' => 'nullable|string|regex:/^[\d\s\+\-\(\)]+$/|max:20',
            'foto' => 'nullable|string',
            'pasatiempos' => 'nullable|string|max:500',
            'deportes' => 'nullable|string|max:500',
            'plato_favorito' => 'nullable|string|max:200',
            'color_favorito' => 'nullable|string|max:100',
            'informacion_adicional' => 'nullable|string|max:1000',
            'contactos_emergencia' => 'nullable|array|max:1',
            'contactos_emergencia.*.nombre' => 'required|string|max:120',
            'contactos_emergencia.*.parentesco' => 'required|string|in:' . implode(',', ContactoEmergencia::PARENTESCOS),
            'contactos_emergencia.*.telefono_country_code' => 'nullable|regex:/^\d{1,4}$/',
            'contactos_emergencia.*.telefono' => 'required|string|regex:/^[\d\s\+\-\(\)]+$/|max:20',
            'contactos_emergencia.*.recibe_notificaciones' => 'sometimes|boolean',
            'contactos_emergencia.*.es_principal' => 'sometimes|boolean',
        ], [
            'genero.in' => 'Selecciona un género válido',
            'celular.regex' => 'El celular del alumno solo admite números',
            'contactos_emergencia.max' => 'Máximo 1 contacto de emergencia extra permitido',
            'contactos_emergencia.*.nombre.required' => 'El nombre del contacto es obligatorio',
            'contactos_emergencia.*.parentesco.required' => 'Selecciona el parentesco del contacto',
            'contactos_emergencia.*.parentesco.in' => 'Selecciona un parentesco válido',
            'contactos_emergencia.*.telefono.required' => 'El teléfono del contacto es obligatorio',
            'contactos_emergencia.*.telefono.regex' => 'El teléfono del contacto solo admite números',
            'contactos_emergencia.*.telefono_country_code.regex' => 'Selecciona un código de país válido',
            'pasatiempos.max' => 'Los pasatiempos no pueden exceder 500 caracteres',
            'deportes.max' => 'Los deportes no pueden exceder 500 caracteres',
            'informacion_adicional.max' => 'La información adicional no puede exceder 1000 caracteres'
        ]);

        // Solo campos del formulario. except() dejaba entrar user_id y password_hijo (fillable).
        $data = $request->only([
            'genero',
            'pais_origen',
            'celular',
            'foto',
            'pasatiempos',
            'deportes',
            'plato_favorito',
            'color_favorito',
            'informacion_adicional',
        ]);

        $contactos = $request->input('contactos_emergencia', []);
        if (!is_array($contactos)) {
            $contactos = [];
        }

        if ($errorTelefonoPadre = $this->errorTelefonoIgualAlPadre($hijo, $contactos)) {
            return back()->withErrors($errorTelefonoPadre)->withInput();
        }

        $data['nums_emergencia'] = $this->syncContactosEmergencia($hijo, $contactos);
        $data['porcentaje_perfil'] = $this->calculatePerfilPercentage($hijo, $data);

        $hijo->update($data);
        $hijo->refresh()->load([
            'contactosEmergencia',
            'user:id,name,phone,parentesco',
            'inscripciones.grupo:id,nombre,ver_fichas',
        ]);

        return redirect()->back()->with([
            'message' => '✅ Perfil actualizado correctamente',
            'hijo' => $this->hijoParaVista($hijo),
        ]);
    }

    // ===========================================
    // HEALTH RECORD (Ficha de Salud) CRUD
    // ===========================================

    /**
     * Store or update health record
     */
    public function storeSaludFicha(Request $request, Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $this->asegurarFichasHabilitadas($hijo);

        $validated = $request->validate([
            'grupo_sanguineo' => 'required|in:O,A,B,AB',
            'factor_rh' => 'required|in:+,-',
            'recibe_tratamientos' => 'required|in:Sí,No',
            'condicion_medica' => 'nullable|string|max:255',
            'nombre_medicamento' => 'nullable|string|max:255',
            'frecuencia' => 'nullable|string|max:255',
            'quien_administra' => 'nullable|string|max:255',
            'observaciones' => 'nullable|string|max:500',
            'detalle_enfermedad' => 'nullable|string|max:255',
            'medicamento_enfermedad' => 'nullable|string|max:255',
            'frecuencia_enfermedad' => 'nullable|string|max:255',
            'quien_administra_enfermedad' => 'nullable|string|max:255',
            'observaciones_enfermedad' => 'nullable|string|max:500',
            'detalle_alergia' => 'nullable|string|max:255',
            'medicamento_control' => 'nullable|string|max:255',
            'frecuencia_alergia' => 'nullable|string|max:255',
            'quien_administra_alergia' => 'nullable|string|max:255',
            'observaciones_alergia' => 'nullable|string|max:500',
            'vacunas_checklist' => 'nullable|array',
            'vacunas_checklist.*' => 'string',
            'dosis_covid' => 'nullable|string|max:255',
            'efectos_covid' => 'nullable|string|max:255',
            'tiene_seguro_particular' => 'required|in:Sí,No',
            'nombre_seguro' => 'nullable|string|max:255',
            'administradora' => 'nullable|string|max:255',
            'numero_poliza' => 'nullable|string|max:255',
            'telefono_contacto' => 'nullable|string|max:20',
            'informacion_adicional' => 'nullable|string|max:2000',
            'archivo_adjunto' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048'
        ]);

        // Convertir los datos del frontend a la estructura JSON esperada por la base de datos
        $dataToSave = [
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => $validated['grupo_sanguineo'],
            'factor_rh' => $validated['factor_rh'],
            'informacion_adicional' => $validated['informacion_adicional'],
            'porcentaje_salud' => $this->calculateSaludPercentage($validated),
        ];

        // Procesar tratamientos actuales
        $tratamientos = [];
        if ($validated['recibe_tratamientos'] === 'Sí' && !empty($validated['condicion_medica'])) {
            $tratamientos[] = [
                'condicion_medica' => $validated['condicion_medica'],
                'medicamento' => $validated['nombre_medicamento'],
                'frecuencia' => $validated['frecuencia'],
                'administrador' => $validated['quien_administra'],
                'observaciones' => $validated['observaciones']
            ];
        }
        $dataToSave['tratamientos_actuales'] = $tratamientos;

        // Procesar enfermedades preexistentes
        $enfermedades = [];
        if (!empty($validated['detalle_enfermedad'])) {
            $enfermedades[] = [
                'enfermedad' => $validated['detalle_enfermedad'],
                'medicamento' => $validated['medicamento_enfermedad'],
                'frecuencia' => $validated['frecuencia_enfermedad'],
                'administrador' => $validated['quien_administra_enfermedad'],
                'observaciones' => $validated['observaciones_enfermedad']
            ];
        }
        $dataToSave['enfermedades_preexistentes'] = $enfermedades;

        // Procesar alergias médicas
        $alergias = [];
        if (!empty($validated['detalle_alergia'])) {
            $alergias[] = [
                'alergia' => $validated['detalle_alergia'],
                'medicamento_control' => $validated['medicamento_control'],
                'frecuencia' => $validated['frecuencia_alergia'],
                'administrador' => $validated['quien_administra_alergia'],
                'observaciones' => $validated['observaciones_alergia']
            ];
        }
        $dataToSave['alergias_medicas'] = $alergias;

        // Procesar vacunas recibidas
        $vacunas = [];
        if (!empty($validated['vacunas_checklist'])) {
            foreach ($validated['vacunas_checklist'] as $vacuna) {
                $vacunas[$vacuna] = true;
            }
            // Agregar información específica de COVID si existe
            if (in_array('COVID-19', $validated['vacunas_checklist'])) {
                $vacunas['covid_dosis'] = $validated['dosis_covid'] ?? '';
                $vacunas['covid_efectos'] = $validated['efectos_covid'] ?? '';
            }
        }
        $dataToSave['vacunas_recibidas'] = $vacunas;

        // Procesar seguros médicos
        $seguros = [];
        // Seguro de la agencia (siempre presente)
        $seguros[] = [
            'tipo' => 'agencia',
            'nombre' => 'Medix Travel',
            'administradora' => 'Medix',
            'numero_poliza' => 'VIAJE-' . date('Y') . '-' . str_pad($hijo->id, 3, '0', STR_PAD_LEFT),
            'telefono_contacto' => '01 400 0000',
            'editable' => false,
            'tooltip' => 'Seguro ya incluido en el viaje, no editable por los padres'
        ];
        // Seguro particular si existe
        if ($validated['tiene_seguro_particular'] === 'Sí' && !empty($validated['nombre_seguro'])) {
            $seguros[] = [
                'tipo' => 'particular',
                'nombre' => $validated['nombre_seguro'],
                'administradora' => $validated['administradora'],
                'numero_poliza' => $validated['numero_poliza'],
                'telefono_contacto' => $validated['telefono_contacto'],
                'editable' => true,
                'tooltip' => ''
            ];
        }
        $dataToSave['seguros_medicos'] = $seguros;

        // Si no suben archivo, se conservan los adjuntos ya guardados.
        $fichaExistente = SaludFicha::where('hijo_id', $hijo->id)->first();
        $archivos = $fichaExistente?->archivos_adjuntos ?? [];
        if (!is_array($archivos)) {
            $archivos = [];
        }
        if (isset($validated['archivo_adjunto']) && $validated['archivo_adjunto']) {
            $archivo = $validated['archivo_adjunto'];
            $nombreArchivo = time() . '_' . $archivo->getClientOriginalName();
            $rutaArchivo = $archivo->storeAs('health_records', $nombreArchivo, 'public');
            $archivos = [$rutaArchivo];
        }
        $dataToSave['archivos_adjuntos'] = $archivos;

        // Usar updateOrCreate para actualizar si existe o crear si no existe
        SaludFicha::updateOrCreate(
            ['hijo_id' => $hijo->id],
            $dataToSave
        );

        return Redirect::back()->with('message', 'Ficha de salud guardada exitosamente.');
    }

    /**
     * Update health record
     */
    public function updateSaludFicha(Request $request, Hijo $hijo)
    {
        // El método updateSaludFicha ahora redirige al storeSaludFicha que maneja tanto crear como actualizar
        return $this->storeSaludFicha($request, $hijo);
    }

    /**
     * Delete health record
     */
    public function destroySaludFicha(Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para eliminar esta ficha.');
        }

        $this->asegurarFichasHabilitadas($hijo);

        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();

        if ($saludFicha) {
            $saludFicha->delete();
            return Redirect::back()->with('message', 'Ficha de salud eliminada exitosamente.');
        }

        return Redirect::back()->with('error', 'No se encontró la ficha de salud.');
    }

    // ===========================================
    // NUTRITION RECORD (Ficha de Nutrición) CRUD
    // ===========================================

    /**
     * Store or update nutrition record
     */
    public function storeNutricionFicha(Request $request, Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para gestionar esta ficha.');
        }

        $this->asegurarFichasHabilitadas($hijo);

        $validated = $request->validate([
            'peso' => 'nullable|numeric|min:0',
            'talla' => 'nullable|numeric|min:0',
            'tiene_alergia_alimentaria' => 'required|in:Sí,No',
            'alimento_alergia' => 'nullable|string|max:500',
            'reaccion_alergia' => 'nullable|string|max:500',
            'alimento_evitar' => 'nullable|string|max:500',
            'especificar_dieta' => 'nullable|string|max:500',
            'detalle_preferencia_alimentaria' => 'nullable|string|max:1000',
            'restriccion_cultural' => 'nullable|string|max:500',
            'necesidades_comidas' => 'nullable|string|max:500',
        ]);

        $fichaExistente = NutricionFicha::where('hijo_id', $hijo->id)->first();

        $dataToSave = [
            'hijo_id' => $hijo->id,
            'peso' => $validated['peso'] ?? $fichaExistente?->peso,
            'talla' => $validated['talla'] ?? $fichaExistente?->talla,
            'alimento_evitar' => $validated['alimento_evitar'] ?? null,
            'especificar_dieta' => $validated['especificar_dieta'] ?? null,
            'detalle_preferencia_alimentaria' => $validated['detalle_preferencia_alimentaria'] ?? null,
            'restriccion_cultural' => $validated['restriccion_cultural'] ?? null,
            'necesidades_comidas' => $validated['necesidades_comidas'] ?? null,
            'porcentaje_nutricion' => $this->calculateNutricionPercentage($validated),
        ];

        if ($validated['tiene_alergia_alimentaria'] === 'Sí') {
            $dataToSave['alimento_alergia'] = $validated['alimento_alergia'] ?? null;
            $dataToSave['reaccion_alergia'] = $validated['reaccion_alergia'] ?? null;
        } else {
            $dataToSave['alimento_alergia'] = '__NO_APLICA__';
            $dataToSave['reaccion_alergia'] = '__NO_APLICA__';
        }

        // Usar updateOrCreate para actualizar si existe o crear si no existe
        NutricionFicha::updateOrCreate(
            ['hijo_id' => $hijo->id],
            $dataToSave
        );

        return Redirect::back()->with('message', 'Ficha nutricional guardada exitosamente.');
    }

    /**
     * Update nutrition record
     */
    public function updateNutricionFicha(Request $request, Hijo $hijo)
    {
        // El método updateNutricionFicha ahora redirige al storeNutricionFicha que maneja tanto crear como actualizar
        return $this->storeNutricionFicha($request, $hijo);
    }

    /**
     * Delete nutrition record
     */
    public function destroyNutricionFicha(Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para eliminar esta ficha.');
        }

        $this->asegurarFichasHabilitadas($hijo);

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        if ($nutricionFicha) {
            $nutricionFicha->delete();
            return Redirect::back()->with('message', 'Ficha nutricional eliminada exitosamente.');
        }

        return Redirect::back()->with('error', 'No se encontró la ficha nutricional.');
    }

    /**
     * Bloquea guardar fichas si ningún grupo del hijo las tiene activadas.
     */
    private function asegurarFichasHabilitadas(Hijo $hijo): void
    {
        if (! $hijo->puedeVerFichas()) {
            abort(403, 'Las fichas médicas y nutricionales no están habilitadas para el grupo de este hijo.');
        }
    }

    private function hijoParaVista(Hijo $hijo): array
    {
        $hijoArray = $hijo->toArray();

        if ($hijo->fecha_nacimiento) {
            $hijoArray['fecha_nacimiento'] = $hijo->fecha_nacimiento->format('Y-m-d');
        }

        $hijoArray['contactos_emergencia'] = $hijo->contactosEmergencia
            ->map(fn (ContactoEmergencia $contacto) => [
                'id' => $contacto->id,
                'nombre' => $contacto->nombre,
                'parentesco' => $contacto->parentesco,
                'telefono' => $contacto->telefono,
                'recibe_notificaciones' => $contacto->recibe_notificaciones,
                'es_principal' => $contacto->es_principal,
            ])
            ->values()
            ->all();

        $hijoArray['padre'] = [
            'name' => $hijo->user?->name ?? '',
            'phone' => $hijo->user?->phone ?? '',
            'parentesco' => ContactoEmergencia::parentescoDesdeUsuario($hijo->user?->parentesco),
        ];

        $hijo->loadMissing('inscripciones.grupo:id,nombre,ver_fichas');
        $hijoArray['grupo'] = $hijo->inscripciones
            ->sortByDesc('id')
            ->first()
            ?->grupo
            ?->nombre ?? '';
        // El frontend sigue leyendo hijo.ver_fichas; ahora sale del grupo, no de la columna del hijo.
        $hijoArray['ver_fichas'] = $hijo->puedeVerFichas();

        return $hijoArray;
    }

    /**
     * El contacto extra no puede repetir el teléfono de la cuenta del padre.
     */
    private function errorTelefonoIgualAlPadre(Hijo $hijo, array $contactos): ?array
    {
        $hijo->loadMissing('user:id,phone');
        $telefonoPadre = WhatsAppService::formatPhoneE164((string) ($hijo->user?->phone ?? ''));

        if ($telefonoPadre === '') {
            return null;
        }

        foreach (array_values($contactos) as $index => $contacto) {
            $telefono = $this->telefonoCompleto($contacto);

            if ($telefono !== '' && $telefono === $telefonoPadre) {
                return [
                    "contactos_emergencia.{$index}.telefono" =>
                        'Este número ya recibe avisos porque es el de tu cuenta. Agrega un familiar distinto.',
                ];
            }
        }

        return null;
    }

    private function soloDigitos(string $telefono): string
    {
        return preg_replace('/\D+/', '', $telefono) ?: '';
    }

    /**
     * Une código de país + número local, igual que el registro del padre.
     */
    private function telefonoCompleto(array $contacto): string
    {
        $local = $this->soloDigitos((string) ($contacto['telefono'] ?? ''));
        $codigo = $this->soloDigitos((string) ($contacto['telefono_country_code'] ?? ''));

        if ($local === '') {
            return '';
        }

        if ($codigo !== '' && !str_starts_with($local, $codigo)) {
            $local = $codigo.$local;
        }

        return WhatsAppService::formatPhoneE164($local);
    }

    /**
     * Reemplaza los contactos extra del hijo y devuelve los teléfonos para nums_emergencia (ficha NFC).
     */
    private function syncContactosEmergencia(Hijo $hijo, array $contactos): array
    {
        $hijo->contactosEmergencia()->delete();

        $telefonos = [];

        foreach (array_values($contactos) as $index => $contacto) {
            $telefono = $this->telefonoCompleto($contacto);
            $nombre = trim((string) ($contacto['nombre'] ?? ''));

            if ($telefono === '' || $nombre === '') {
                continue;
            }

            $hijo->contactosEmergencia()->create([
                'nombre' => $nombre,
                'parentesco' => trim((string) ($contacto['parentesco'] ?? 'Otros')),
                'telefono' => $telefono,
                'recibe_notificaciones' => filter_var(
                    $contacto['recibe_notificaciones'] ?? true,
                    FILTER_VALIDATE_BOOLEAN
                ),
                'es_principal' => $index === 0,
            ]);

            $telefonos[] = $telefono;
        }

        return $telefonos;
    }

    private function calculatePerfilPercentage(Hijo $hijo, array $data): int
    {
        $numsEmergencia = $data['nums_emergencia'] ?? $hijo->nums_emergencia ?? [];
        $hasEmergencyContact = collect($numsEmergencia)
            ->contains(fn ($numero) => $this->hasFilledValue($numero));

        return $hasEmergencyContact ? 100 : 0;
    }

    private function calculateSaludPercentage(array $data): int
    {
        $totalFields = 4;
        $filledFields = $this->countFilledFields([
            $data['grupo_sanguineo'] ?? null,
            $data['factor_rh'] ?? null,
            $data['recibe_tratamientos'] ?? null,
            $data['tiene_seguro_particular'] ?? null,
        ]);

        if (($data['recibe_tratamientos'] ?? null) === 'Sí') {
            $tratamientoFields = [
                $data['condicion_medica'] ?? null,
                $data['nombre_medicamento'] ?? null,
                $data['frecuencia'] ?? null,
                $data['quien_administra'] ?? null,
            ];

            $totalFields += count($tratamientoFields);
            $filledFields += $this->countFilledFields($tratamientoFields);
        }

        $enfermedadFields = [
            $data['detalle_enfermedad'] ?? null,
            $data['medicamento_enfermedad'] ?? null,
            $data['frecuencia_enfermedad'] ?? null,
            $data['quien_administra_enfermedad'] ?? null,
        ];

        if ($this->countFilledFields($enfermedadFields) > 0) {
            $totalFields += count($enfermedadFields);
            $filledFields += $this->countFilledFields($enfermedadFields);
        }

        $alergiaFields = [
            $data['detalle_alergia'] ?? null,
            $data['medicamento_control'] ?? null,
            $data['frecuencia_alergia'] ?? null,
            $data['quien_administra_alergia'] ?? null,
        ];

        if ($this->countFilledFields($alergiaFields) > 0) {
            $totalFields += count($alergiaFields);
            $filledFields += $this->countFilledFields($alergiaFields);
        }

        $vacunasChecklist = $data['vacunas_checklist'] ?? [];
        if (!empty($vacunasChecklist)) {
            $totalFields += 1;
            $filledFields += 1;

            if (in_array('COVID-19', $vacunasChecklist, true)) {
                $totalFields += 1;
                $filledFields += $this->countFilledFields([
                    $data['dosis_covid'] ?? null,
                ]);
            }
        }

        if (($data['tiene_seguro_particular'] ?? null) === 'Sí') {
            $seguroFields = [
                $data['nombre_seguro'] ?? null,
                $data['administradora'] ?? null,
                $data['numero_poliza'] ?? null,
                $data['telefono_contacto'] ?? null,
            ];

            $totalFields += count($seguroFields);
            $filledFields += $this->countFilledFields($seguroFields);
        }

        return $this->calculatePercentage($filledFields, $totalFields);
    }

    private function calculateNutricionPercentage(array $data): int
    {
        $totalFields = 2;
        $filledFields = $this->countFilledFields([
            $data['tiene_alergia_alimentaria'] ?? null,
            $data['especificar_dieta'] ?? null,
        ]);

        if (($data['tiene_alergia_alimentaria'] ?? null) === 'Sí') {
            $alergiaFields = [
                $data['alimento_alergia'] ?? null,
                $data['reaccion_alergia'] ?? null,
            ];

            $totalFields += count($alergiaFields);
            $filledFields += $this->countFilledFields($alergiaFields);
        }

        return $this->calculatePercentage($filledFields, $totalFields);
    }

    private function calculateFixedPercentage(array $fields): int
    {
        return $this->calculatePercentage(
            $this->countFilledFields($fields),
            count($fields)
        );
    }

    private function calculatePercentage(int $filledFields, int $totalFields): int
    {
        if ($totalFields === 0) {
            return 0;
        }

        return (int) round(($filledFields / $totalFields) * 100);
    }

    private function countFilledFields(array $fields): int
    {
        return collect($fields)->filter(fn ($field) => $this->hasFilledValue($field))->count();
    }

    private function hasFilledValue($value): bool
    {
        if (is_array($value)) {
            return count(array_filter($value, fn ($item) => $this->hasFilledValue($item))) > 0;
        }

        return !is_null($value) && trim((string) $value) !== '';
    }
}
