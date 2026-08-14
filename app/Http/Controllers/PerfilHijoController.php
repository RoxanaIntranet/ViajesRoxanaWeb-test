<?php

namespace App\Http\Controllers;

use App\Models\Hijo;
use App\Models\SaludFicha;
use App\Models\NutricionFicha;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;

class PerfilHijoController extends Controller
{
    public function show(Hijo $hijo)
    {
        // Verificar que el hijo pertenece al usuario autenticado
        if ($hijo->user_id !== auth()->id()) {
            abort(403, 'No tienes permisos para ver este perfil.');
        }

        // Formatear datos para la vista
        $hijoArray = $hijo->toArray();

        // Asegurar que fecha_nacimiento esté en formato Y-m-d para el input date
        if ($hijo->fecha_nacimiento) {
            $hijoArray['fecha_nacimiento'] = $hijo->fecha_nacimiento->format('Y-m-d');
        }

        // Cargar las fichas de salud y nutrición si existen
        $saludFicha = SaludFicha::where('hijo_id', $hijo->id)->first();
        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        return Inertia::render('PerfilHijo', [
            'hijo' => $hijoArray,
            'saludFicha' => $saludFicha,
            'nutricionFicha' => $nutricionFicha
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
            'nums_emergencia' => 'nullable|array|max:2',
            'nums_emergencia.*' => 'required|string|regex:/^[\d\s\+\-\(\)]+$/|max:20'
        ], [
            'genero.in' => 'Selecciona un género válido',
            'celular.regex' => 'El celular del alumno solo admite números',
            'nums_emergencia.max' => 'Máximo 2 números de emergencia permitidos',
            'nums_emergencia.*.regex' => 'Los números de emergencia solo admiten números',
            'pasatiempos.max' => 'Los pasatiempos no pueden exceder 500 caracteres',
            'deportes.max' => 'Los deportes no pueden exceder 500 caracteres',
            'informacion_adicional.max' => 'La información adicional no puede exceder 1000 caracteres'
        ]);

        // Nombre, documento y fecha vienen de la pre-inscripción; no se editan aquí.
        $data = $request->except([
            'doc_tipo',
            'nombres',
            'doc_numero',
            'fecha_nacimiento',
            'grado',
            'seccion',
            'pasaporte',
        ]);

        // Filtrar números de emergencia vacíos si existen
        if (isset($data['nums_emergencia'])) {
            // Filtrar números vacíos y limpiar espacios
            $data['nums_emergencia'] = array_filter($data['nums_emergencia'], function ($num) {
                return !empty(trim($num));
            });

            // Reindexar array para evitar índices faltantes
            $data['nums_emergencia'] = array_values($data['nums_emergencia']);
        } else {
            // Si no hay números, guardar array vacío
            $data['nums_emergencia'] = [];
        }

        $data['porcentaje_perfil'] = $this->calculatePerfilPercentage($hijo, $data);

        $hijo->update($data);

        // Refrescar el modelo para obtener los datos actualizados de la base de datos
        $hijo->refresh();

        // El cast automático del modelo ya maneja la conversión a array
        $hijoArray = $hijo->toArray();

        return redirect()->back()->with([
            'message' => '✅ Perfil actualizado correctamente',
            'hijo' => $hijoArray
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

        // Procesar archivos adjuntos
        $archivos = [];
        if (isset($validated['archivo_adjunto']) && $validated['archivo_adjunto']) {
            $archivo = $validated['archivo_adjunto'];
            $nombreArchivo = time() . '_' . $archivo->getClientOriginalName();
            $rutaArchivo = $archivo->storeAs('health_records', $nombreArchivo, 'public');
            $archivos[] = $rutaArchivo;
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

        $nutricionFicha = NutricionFicha::where('hijo_id', $hijo->id)->first();

        if ($nutricionFicha) {
            $nutricionFicha->delete();
            return Redirect::back()->with('message', 'Ficha nutricional eliminada exitosamente.');
        }

        return Redirect::back()->with('error', 'No se encontró la ficha nutricional.');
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
