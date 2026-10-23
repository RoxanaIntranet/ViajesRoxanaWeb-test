<?php

namespace App\Models;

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
     * URL pública de la imagen, o null si el paquete aún no tiene foto.
     * El frontend usa esto para mostrar la imagen o un placeholder.
     */
    public function getImagenUrlAttribute(): ?string
    {
        if (!$this->imagen) {
            return null;
        }

        $path = ltrim($this->imagen, '/');

        // Paquetes creados con el guardado en storage/ (ya revertido).
        // El archivo se copió a public/img/paquetes con el mismo nombre.
        if (str_starts_with($path, 'paquetes/')) {
            return '/img/' . $path;
        }

        return '/' . $path;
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
