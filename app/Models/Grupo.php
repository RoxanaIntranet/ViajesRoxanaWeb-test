<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

class Grupo extends Model
{
    protected $table = 'grupos';

    protected $fillable = [
        'paquete_id',
        'gps_device_id',
        'url_mapa_gps',
        'gps_activo',
        'url_mapa_equipaje',
        'doctor_id',
        'nombre',
        'imagen',
        'codigo',
        'codigo_vuelo',
        'aerolinea',
        'fecha_inicio',
        'fecha_fin',
        'capacidad',
        'activo',
        'ver_fichas',
        'documentos_links',
        'tipo_viaje',
        'kg_cabina',
        'kg_bodega',
    ];

    protected $casts = [
        'activo' => 'boolean',
        'gps_activo' => 'boolean',
        'ver_fichas' => 'boolean',
        'capacidad' => 'integer',
        'fecha_inicio' => 'date:Y-m-d',
        'fecha_fin' => 'date:Y-m-d',
        'documentos_links' => 'array',
        'tipo_viaje' => 'integer',
        'kg_cabina' => 'integer',
        'kg_bodega' => 'integer',
    ];

    protected $attributes = [
        'ver_fichas' => true,
        'tipo_viaje' => self::TIPO_VIAJE_PROMOCION,
        'kg_cabina' => self::KG_CABINA_DEFECTO,
        'kg_bodega' => self::KG_BODEGA_DEFECTO,
    ];

    public const TIPO_VIAJE_PROMOCION = 1;

    public const TIPO_VIAJE_ESTUDIO = 2;

    public const TIPO_VIAJE_FULL_DAY = 3;

    public const TIPO_VIAJE_CITY = 4;

    public const KG_EQUIPAJE_MIN = 1;

    public const KG_EQUIPAJE_MAX = 40;

    public const KG_CABINA_DEFECTO = 8;

    public const KG_BODEGA_DEFECTO = 23;

    /**
     * Nombres Lucide permitidos en documentos_links[].icono.
     * Cada item guarda titulo, icono, path (storage privado) y nombre_original.
     * Debe coincidir con DOCUMENTO_ICONOS en resources/js/utils/documentoIcons.js.
     */
    public const DOCUMENTO_ICONOS = [
        'FileText',
        'FileDown',
        'ClipboardList',
        'Luggage',
        'Briefcase',
        'Route',
        'MapPin',
        'Navigation',
        'Plane',
        'ShieldCheck',
        'HeartPulse',
        'IdCard',
        'BookOpen',
        'Calendar',
        'Hotel',
        'Ticket',
        'Users',
        'Phone',
        'Wallet',
        'AlertTriangle',
        'CloudSun',
        'Shirt',
    ];

    public function paquete()
    {
        return $this->belongsTo(Paquete::class);
    }

    public function doctor()
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function autorizaciones()
    {
        return $this->hasMany(Autorizacion::class);
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class);
    }

    public function trazabilidades()
    {
        return $this->hasMany(Trazabilidad::class);
    }

    public function subgrupos()
    {
        return $this->hasMany(Subgrupo::class);
    }

    public function pagos()
    {
        return $this->hasMany(Pago::class);
    }

    public function participantes()
    {
        return $this->hasMany(Participante::class);
    }

    /**
     * Plazas del padrón que siguen operativas (excluye canceladas).
     */
    public function participantesActivos()
    {
        return $this->participantes()->where('estado', '!=', Participante::ESTADO_CANCELADO);
    }

    public function itinerarios()
    {
        return $this->hasMany(GrupoItinerario::class)->orderBy('fecha')->orderBy('hora')->orderBy('id');
    }

    public function cronogramas()
    {
        return $this->hasMany(GrupoCronograma::class)->orderBy('fecha')->orderBy('hora')->orderBy('id');
    }

    /**
     * Itinerario listo para selects (trazabilidad y ficha NFC): un bloque por día.
     */
    public function itinerarioAgrupadoPorDia(): array
    {
        return $this->mensajesAgrupadosPorDia(GrupoItinerario::class);
    }

    /**
     * Cronograma listo para el select de Mensajes a alumnos: un bloque por día.
     */
    public function cronogramaAgrupadoPorDia(): array
    {
        return $this->mensajesAgrupadosPorDia(GrupoCronograma::class);
    }

    /**
     * @param  class-string<GrupoItinerario|GrupoCronograma>  $modelo
     */
    private function mensajesAgrupadosPorDia(string $modelo): array
    {
        $itemsPorFecha = $modelo::query()
            ->where('grupo_id', $this->id)
            ->orderBy('fecha')
            ->orderBy('hora')
            ->orderBy('id')
            ->get()
            ->groupBy(fn (GrupoItinerario|GrupoCronograma $item) => $item->fecha->toDateString());

        return $this->diasDelViaje()->values()->map(function ($dia, $indice) use ($itemsPorFecha) {
            $fecha = $dia->toDateString();

            return [
                'fecha' => $fecha,
                'numero' => $indice + 1,
                'etiqueta' => ucfirst($dia->copy()->locale('es')->isoFormat('dddd D [de] MMMM')),
                'items' => $itemsPorFecha
                    ->get($fecha, collect())
                    ->map(fn (GrupoItinerario|GrupoCronograma $item) => $item->toListado())
                    ->values()
                    ->all(),
            ];
        })->all();
    }

    /**
     * Un solo día si inicio y fin coinciden (Full Day u otro viaje de jornada única).
     * La UI del itinerario usa las fechas, no tipo_viaje.
     */
    public function esViajeDeUnSoloDia(): bool
    {
        if (! $this->fecha_inicio || ! $this->fecha_fin) {
            return true;
        }

        return $this->fecha_inicio->equalTo($this->fecha_fin);
    }

    /**
     * Cada fecha del viaje, de inicio a fin inclusive.
     */
    public function diasDelViaje(): Collection
    {
        $dias = collect();

        if (! $this->fecha_inicio || ! $this->fecha_fin) {
            return $dias;
        }

        $cursor = $this->fecha_inicio->copy()->startOfDay();
        $fin = $this->fecha_fin->copy()->startOfDay();

        while ($cursor->lte($fin)) {
            $dias->push($cursor->copy());
            $cursor->addDay();
        }

        return $dias;
    }

    public function scopeActivos($query)
    {
        return $query->where('activo', true);
    }

    /**
     * En viajes full day el colegio suele no entregar fecha de nacimiento;
     * la vinculación del padre puede hacerse solo con el documento.
     */
    public function permiteVinculacionSinFechaNacimiento(): bool
    {
        return (int) $this->tipo_viaje === self::TIPO_VIAJE_FULL_DAY;
    }

    /**
     * Opciones que ve el padre. Un kilo vacío no se ofrece.
     * Sin grupo, o sin kilos en un viaje que sí pide maleta, se usa 8 y 23.
     *
     * @return array<int, array{value: int, title: string, hint: string, label: string, kg: int}>
     */
    public static function opcionesPara(?self $grupo): array
    {
        if (! $grupo || ($grupo->kg_cabina === null && $grupo->kg_bodega === null)) {
            if ($grupo && (int) $grupo->tipo_viaje === self::TIPO_VIAJE_FULL_DAY) {
                return [];
            }

            return self::opcionesDesdeKilos(self::KG_CABINA_DEFECTO, self::KG_BODEGA_DEFECTO);
        }

        return self::opcionesDesdeKilos($grupo->kg_cabina, $grupo->kg_bodega);
    }

    /**
     * @return array<int, array{value: int, title: string, hint: string, label: string, kg: int}>
     */
    public static function opcionesDesdeKilos(mixed $kgCabina, mixed $kgBodega): array
    {
        $opciones = [];

        if (is_numeric($kgCabina)) {
            $opciones[] = self::opcionEquipaje(Equipaje::TIPO_CABINA, (int) $kgCabina);
        }

        if (is_numeric($kgBodega)) {
            $opciones[] = self::opcionEquipaje(Equipaje::TIPO_BODEGA, (int) $kgBodega);
        }

        return $opciones;
    }

    /**
     * @return array{value: int, title: string, hint: string, label: string, kg: int}
     */
    private static function opcionEquipaje(int $rol, int $kg): array
    {
        $titulo = Equipaje::tipos()[$rol];

        return [
            'value' => $rol,
            'title' => $titulo,
            'hint' => $kg.' kg',
            'label' => Equipaje::etiqueta($rol, $kg),
            'kg' => $kg,
        ];
    }

    public function pesoDeRol(int $rol): ?int
    {
        foreach (self::opcionesPara($this) as $opcion) {
            if ((int) $opcion['value'] === $rol) {
                return (int) $opcion['kg'];
            }
        }

        return null;
    }

    public function tieneMaletasDeRol(int $rol): bool
    {
        return Equipaje::query()
            ->where('tip_maleta', $rol)
            ->whereHas('hijo.inscripciones', fn ($query) => $query->where('grupo_id', $this->id))
            ->exists();
    }

    /**
     * Suma de cupos ya reservados en subgrupos.
     * En edición se excluye el subgrupo actual para no contarlo dos veces.
     */
    public function capacidadAsignadaASubgrupos(?int $exceptoSubgrupoId = null): int
    {
        $query = $this->subgrupos();

        if ($exceptoSubgrupoId !== null) {
            $query->whereKeyNot($exceptoSubgrupoId);
        }

        return (int) $query->sum('capacidad_maxima');
    }

    /**
     * Cupos que aún se pueden repartir en subgrupos.
     * Null = el grupo no tiene tope de capacidad.
     */
    public function capacidadDisponibleParaSubgrupos(?int $exceptoSubgrupoId = null): ?int
    {
        if ($this->capacidad === null || $this->capacidad < 1) {
            return null;
        }

        return max(0, $this->capacidad - $this->capacidadAsignadaASubgrupos($exceptoSubgrupoId));
    }

    /**
     * La suma de capacidades de los subgrupos no puede superar la del grupo.
     */
    public function permiteCapacidadSubgrupo(int $capacidadMaxima, ?int $exceptoSubgrupoId = null): bool
    {
        if ($capacidadMaxima < 1) {
            return false;
        }

        $disponible = $this->capacidadDisponibleParaSubgrupos($exceptoSubgrupoId);

        if ($disponible === null) {
            return true;
        }

        return $capacidadMaxima <= $disponible;
    }
}
