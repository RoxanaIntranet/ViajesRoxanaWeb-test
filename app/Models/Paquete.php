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

        return '/' . ltrim($this->imagen, '/');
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
