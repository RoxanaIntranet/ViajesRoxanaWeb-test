<?php

namespace App\Models;

use App\Services\ImageStorageService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Equipaje extends Model
{
    use HasFactory;

    // Rol de la pieza. Los kilos viven en peso_kg y salen de la configuración del grupo.
    public const TIPO_CABINA = 1;

    public const TIPO_BODEGA = 2;

    protected $table = 'equipajes';

    protected $fillable = [
        'hijo_id',
        'tip_maleta',
        'peso_kg',
        'num_etiqueta',
        'color',
        'caracteristicas',
        'estado_maleta',
        'tiene_comprobante',
        'comprobante',
        'conformidad_at',
        'resumen_confirmado_at',
        'marca',
        'images',
        'images1',
        'images2',
        'lugar_regis',
    ];

    protected $casts = [
        'tip_maleta' => 'integer',
        'peso_kg' => 'integer',
        'resumen_confirmado_at' => 'datetime',
        'tiene_comprobante' => 'boolean',
        'conformidad_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    protected $appends = [
        'comprobante_url',
        'images_url',
        'images1_url',
        'images2_url',
        'imagenes_urls',
    ];

    /**
     * Relación con el modelo Hijo
     */
    public function hijo(): BelongsTo
    {
        return $this->belongsTo(Hijo::class);
    }

    public function pulseraNfc()
    {
        return $this->hasOne(PulseraNfc::class);
    }

    /**
     * Rol guardado => nombre visible. Los kilos se agregan aparte, porque cambian por grupo.
     */
    public static function tipos(): array
    {
        return [
            self::TIPO_CABINA => 'Maleta de cabina',
            self::TIPO_BODEGA => 'Maleta de bodega',
        ];
    }

    public static function etiqueta(mixed $tipo, mixed $kg = null): ?string
    {
        if ($tipo === null || $tipo === '') {
            return null;
        }

        $nombre = self::tipos()[(int) $tipo] ?? null;
        if ($nombre === null) {
            return null;
        }

        $kilos = is_numeric($kg) ? (int) $kg : null;

        return $kilos ? "{$nombre} ({$kilos} kg)" : $nombre;
    }

    public function etiquetaTipo(): string
    {
        return self::etiqueta($this->tip_maleta, $this->peso_kg) ?? 'Maleta registrada';
    }

    /**
     * Obtener los tipos de maleta disponibles
     */
    public static function getTiposMaleta(): array
    {
        return self::tipos();
    }

    /**
     * Scope para filtrar por hijo
     */
    public function scopeByHijo($query, $hijoId)
    {
        return $query->where('hijo_id', $hijoId);
    }

    /**
     * Scope para filtrar por tipo de maleta
     */
    public function scopeByTipoMaleta($query, $tipo)
    {
        return $query->where('tip_maleta', $tipo);
    }

    /**
     * Obtener las imágenes como array
     */
    public function getImagenesAttribute()
    {
        $imagenes = [];
        if ($this->images) $imagenes[] = $this->images;
        if ($this->images1) $imagenes[] = $this->images1;
        if ($this->images2) $imagenes[] = $this->images2;
        return array_filter($imagenes);
    }

    public function getImagesUrlAttribute(): ?string
    {
        return $this->imageUrl($this->images);
    }

    public function getComprobanteUrlAttribute(): ?string
    {
        return $this->imageUrl($this->comprobante);
    }

    public function getImages1UrlAttribute(): ?string
    {
        return $this->imageUrl($this->images1);
    }

    public function getImages2UrlAttribute(): ?string
    {
        return $this->imageUrl($this->images2);
    }

    public function getImagenesUrlsAttribute(): array
    {
        return array_values(array_filter([
            $this->images_url,
            $this->images1_url,
            $this->images2_url,
        ]));
    }

    protected static function booted()
    {
        static::deleting(function ($equipaje) {
            PulseraNfc::query()
                ->where('equipaje_id', $equipaje->id)
                ->get()
                ->each(function (PulseraNfc $pulsera) {
                    $pulsera->equipaje_id = null;

                    // Si sigue colgada del alumno, la etiqueta física no se libera.
                    if (! $pulsera->hijo_id && ! $pulsera->participante_id
                        && (int) $pulsera->estado === PulseraNfc::ESTADO_ASIGNADA) {
                        $pulsera->estado = PulseraNfc::ESTADO_DISPONIBLE;
                    }

                    $pulsera->save();
                });
        });
    }

    private function imageUrl(?string $path): ?string
    {
        return app(ImageStorageService::class)->url($path);
    }
}
