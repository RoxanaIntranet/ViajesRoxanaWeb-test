<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Storage;

class MediaController extends Controller
{
    /**
     * Muestra una foto guardada en storage. public/ no es escribible en el servidor,
     * así que el archivo no puede vivir ahí ni depender de storage:link.
     */
    public function show(string $path)
    {
        $path = str_replace('\\', '/', $path);

        if (str_contains($path, '..') || ! preg_match('#^[A-Za-z0-9._/-]+\.(jpe?g|png|gif|webp)$#i', $path)) {
            abort(404);
        }

        if (! Storage::disk('public')->exists($path)) {
            abort(404);
        }

        return response()->file(Storage::disk('public')->path($path));
    }
}
