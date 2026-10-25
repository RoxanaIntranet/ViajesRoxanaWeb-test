<?php

namespace App\Models;

use App\Services\ImageStorageService;
use Illuminate\Database\Eloquent\Model;

class Paquete extends Model
{
    protected $table = 'paquetes';
    
    protected $fillable = [
        'nombre',
        'destino',
        'descripcion',
        'imagen',
        'activo'
    ];

    protected $appends = [
        'imagen_url',
    ];

    protected $casts = [
        'activo' => 'boolean'
    ];

    /**
     * img/paquetes/foto.jpg se muestra en /img/paquetes/foto.jpg.
     */
    public function getImagenUrlAttribute(): ?string
    {
        return app(ImageStorageService::class)->url($this->imagen);
    }

    public function grupos()
    {
        return $this->hasMany(Grupo::class);
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class);
    }

    public function recorridos()
    {
        return $this->hasMany(RecorridoPaquete::class)->orderBy('orden');
    }
}
