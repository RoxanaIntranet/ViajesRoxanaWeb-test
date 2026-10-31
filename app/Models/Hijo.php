<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Hijo extends Model
{
    use HasFactory;

    protected $table = 'hijos';

    protected $fillable = [
        'user_id',
        'nombres',
        'doc_tipo',
        'doc_numero',
        'password_hijo',
        'nums_emergencia',
        'fecha_nacimiento',
        'genero',
        'pais_origen',
        'celular',
        'grado',
        'seccion',
        'pasaporte',
        'foto',
        'pasatiempos',
        'deportes',
        'plato_favorito',
        'color_favorito',
        'informacion_adicional',
        'ver_fichas',
        'porcentaje_perfil',
    ];

    protected $hidden = [
        'password_hijo',
    ];

    protected $casts = [
        'nums_emergencia' => 'array',
        'fecha_nacimiento' => 'date',
        'ver_fichas' => 'boolean',
        'porcentaje_perfil' => 'integer',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class);
    }

    public function saludFichas()
    {
        return $this->hasMany(SaludFicha::class);
    }

    public function saludFicha()
    {
        return $this->hasOne(SaludFicha::class);
    }

    public function nutricionFichas()
    {
        return $this->hasMany(NutricionFicha::class);
    }

    public function nutricionFicha()
    {
        return $this->hasOne(NutricionFicha::class);
    }

    public function equipajes()
    {
        return $this->hasMany(Equipaje::class);
    }

    public function geolocalizaciones()
    {
        return $this->hasMany(Geolocalizacion::class);
    }

    public function trazabilidades()
    {
        return $this->hasMany(Trazabilidad::class);
    }

    public function pulseraNfc()
    {
        return $this->hasOne(PulseraNfc::class)
            ->where('tipo', PulseraNfc::TIPO_ALUMNO);
    }

    public function pulserasMaleta()
    {
        return $this->hasMany(PulseraNfc::class)
            ->where('tipo', PulseraNfc::TIPO_MALETA);
    }

    public function contactosEmergencia()
    {
        return $this->hasMany(ContactoEmergencia::class)
            ->orderByDesc('es_principal')
            ->orderBy('id');
    }

    /**
     * Las fichas médica y nutricional se muestran si al menos un grupo
     * de inscripción las tiene activadas (grupos.ver_fichas).
     */
    public function puedeVerFichas(): bool
    {
        if ($this->relationLoaded('inscripciones')) {
            return $this->inscripciones->contains(
                fn ($inscripcion) => (bool) ($inscripcion->grupo?->ver_fichas)
            );
        }

        return $this->inscripciones()
            ->whereHas('grupo', fn ($query) => $query->where('ver_fichas', true))
            ->exists();
    }

    /**
     * Teléfonos para ficha NFC y avisos: prioriza la tabla nueva y cae a nums_emergencia.
     */
    public function telefonosEmergencia(): array
    {
        $desdeContactos = $this->relationLoaded('contactosEmergencia')
            ? $this->contactosEmergencia
                ->pluck('telefono')
                ->filter(fn ($telefono) => filled($telefono))
                ->values()
                ->all()
            : [];

        if ($desdeContactos !== []) {
            return $desdeContactos;
        }

        return $this->nums_emergencia ?? [];
    }

    /**
     * Subgrupo del viaje que está en curso hoy.
     * La asistencia del monitoreo es de ese día y de ese subgrupo.
     * No es un dato fijo del alumno: mañana la lista vuelve a empezar.
     */
    public function subgrupoEnCursoHoyId(): ?int
    {
        $subgrupoId = $this->inscripciones()
            ->whereNotNull('subgrupo_id')
            ->whereHas('subgrupo', fn ($query) => $query->conViajeEnCursoHoy())
            ->latest('id')
            ->value('subgrupo_id');

        return $subgrupoId ? (int) $subgrupoId : null;
    }

    protected static function booted()
    {
        static::deleting(function ($hijo) {
            // Antes de borrar inscripciones: si no, el cupo queda "vinculado" sin hijo.
            Participante::liberarPorHijo($hijo->id);

            PulseraNfc::where('hijo_id', $hijo->id)->update([
                'hijo_id' => null,
                'estado' => PulseraNfc::ESTADO_DISPONIBLE,
            ]);

            $hijo->contactosEmergencia()->delete();
            $hijo->inscripciones()->delete();
            $hijo->saludFichas()->delete();
            $hijo->nutricionFichas()->delete();
            $hijo->equipajes()->delete();
            $hijo->geolocalizaciones()->delete();
            $hijo->trazabilidades()->delete();
        });
    }

    // Accessor para asegurar que nums_emergencia siempre sea un array
    public function getNumsEmergenciaAttribute($value)
    {
        if (is_null($value) || $value === '') {
            return [];
        }

        if (is_string($value)) {
            $decoded = json_decode($value, true);

            return is_array($decoded) ? $decoded : [];
        }

        return is_array($value) ? $value : [];
    }
}
