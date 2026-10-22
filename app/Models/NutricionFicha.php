<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NutricionFicha extends Model
{
    use HasFactory;

    protected $fillable = [
        'hijo_id',
        'package_id',
        'peso',
        'talla',
        'alimento_alergia',
        'reaccion_alergia',
        'indicaciones_reaccion',
        'alimentacion_medica',
        'indicaciones_alimentarias',
        'alimento_evitar',
        'especificar_dieta',
        'detalle_preferencia_alimentaria',
        'restriccion_cultural',
        'necesidades_comidas',
        'porcentaje_nutricion'
    ];

    protected $casts = [
        'porcentaje_nutricion' => 'integer'
    ];

    public function hijo()
    {
        return $this->belongsTo(Hijo::class);
    }

    /**
     * Alergia alimentaria real. `__NO_APLICA__` es la respuesta «no tiene».
     */
    public function etiquetaAlergia(): ?string
    {
        $valor = trim((string) ($this->alimento_alergia ?? ''));

        if ($valor === '' || $valor === '__NO_APLICA__') {
            return null;
        }

        return $valor;
    }

    public function paquete()
    {
        return $this->belongsTo(Paquete::class, 'package_id');
    }

    /**
     * Convertir los datos a estructura individual para el frontend
     */
    public function toArray()
    {
        $array = parent::toArray();

        // Determinar las respuestas basándose en si los campos contienen el valor especial
        $array['tiene_alergia_alimentaria'] = ($this->alimento_alergia === '__NO_APLICA__') ? 'No' :
            (!empty($this->alimento_alergia) ? 'Sí' : '');

        $array['evita_alimentos'] = ($this->alimento_evitar === '__NO_APLICA__') ? 'No' :
            (!empty($this->alimento_evitar) ? 'Sí' : '');

        $array['tiene_dieta_especial'] = ($this->especificar_dieta === '__NO_APLICA__') ? 'No' :
            (!empty($this->especificar_dieta) ? 'Sí' : '');

        $array['tiene_preferencia_alimentaria'] = ($this->detalle_preferencia_alimentaria === '__NO_APLICA__') ? 'No' :
            (!empty($this->detalle_preferencia_alimentaria) ? 'Sí' : '');

        // Limpiar los valores especiales para mostrar campos vacíos en el frontend.
        // Nota: algunas vistas cargan solo columnas parciales, por eso usamos ?? null
        // para evitar "Undefined array key".
        if (($array['alimento_alergia'] ?? null) === '__NO_APLICA__') {
            $array['alimento_alergia'] = '';
        }
        if (($array['reaccion_alergia'] ?? null) === '__NO_APLICA__') {
            $array['reaccion_alergia'] = '';
        }
        if (($array['alimento_evitar'] ?? null) === '__NO_APLICA__') {
            $array['alimento_evitar'] = '';
        }
        if (($array['especificar_dieta'] ?? null) === '__NO_APLICA__') {
            $array['especificar_dieta'] = '';
        }
        if (($array['detalle_preferencia_alimentaria'] ?? null) === '__NO_APLICA__') {
            $array['detalle_preferencia_alimentaria'] = '';
        }

        return $array;
    }
}
