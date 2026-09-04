<?php

namespace App\Http\Controllers;

use App\Models\Paquete;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

class PaqueteController extends Controller
{
    // Misma carpeta pública que el resto de uploads (equipaje). En producción
    // www-data debe poder escribir aquí: chown + chmod 775 tras el deploy.
    private const IMAGEN_DIR = 'img/paquetes';

    public function index(Request $request)
    {
        $query = Paquete::query();

        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('nombre', 'like', "%{$search}%")
                  ->orWhere('destino', 'like', "%{$search}%");
            });
        }

        $paquetes = $query->with('recorridos')->orderBy('created_at', 'desc')->paginate(10);

        return Inertia::render('Paquetes/Index', [
            'paquetes' => $paquetes,
            'filters' => $request->only(['search'])
        ]);
    }

    public function create()
    {
        return Inertia::render('Paquetes/Create');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nombre' => 'required|string|max:255',
            'destino' => 'required|string|max:255',
            'descripcion' => 'nullable|string',
            // El front comprime a ~700 KB; 2048 KB queda como tope de seguridad.
            'imagen' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'activo' => 'boolean'
        ]);

        $validated['activo'] = $request->boolean('activo', true);

        if ($request->hasFile('imagen')) {
            $validated['imagen'] = $this->storeImagen($request->file('imagen'));
        } else {
            unset($validated['imagen']);
        }

        Paquete::create($validated);

        return Redirect::route('paquetes.index')
                      ->with('success', 'Paquete creado exitosamente.');
    }

    public function edit(Paquete $paquete)
    {
        return Inertia::render('Paquetes/Edit', [
            'paquete' => $paquete,
        ]);
    }

    public function update(Request $request, Paquete $paquete)
    {
        $validated = $request->validate([
            'nombre' => 'required|string|max:255',
            'destino' => 'required|string|max:255',
            'descripcion' => 'nullable|string',
            // El front comprime a ~700 KB; 2048 KB queda como tope de seguridad.
            'imagen' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            'activo' => 'boolean'
        ]);

        $validated['activo'] = $request->boolean('activo', $paquete->activo);

        if ($request->hasFile('imagen')) {
            $this->deleteImagen($paquete->imagen);
            $validated['imagen'] = $this->storeImagen($request->file('imagen'));
        } else {
            unset($validated['imagen']);
        }

        $paquete->update($validated);

        return Redirect::route('paquetes.index')
                      ->with('success', 'Paquete actualizado exitosamente.');
    }

    public function destroy(Paquete $paquete)
    {
        if ($paquete->grupos()->count() > 0) {
            return Redirect::back()
                          ->with('error', 'No se puede eliminar el paquete porque tiene grupos asociados.');
        }

        $this->deleteImagen($paquete->imagen);
        $paquete->delete();

        return Redirect::route('paquetes.index')
                      ->with('success', 'Paquete eliminado exitosamente.');
    }

    private function storeImagen(UploadedFile $file): string
    {
        $directory = public_path(self::IMAGEN_DIR);

        if (!is_dir($directory) && !@mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw ValidationException::withMessages([
                'imagen' => 'No se pudo crear la carpeta de imágenes. Contacta al administrador.',
            ]);
        }

        // Si el dueño es el proceso PHP, 775 permite que www-data escriba.
        if (!is_writable($directory)) {
            @chmod($directory, 0775);
        }

        $extension = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'jpg');
        if (!in_array($extension, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
            $extension = 'jpg';
        }

        $filename = time() . '_' . uniqid() . '.' . $extension;
        $destination = $directory . DIRECTORY_SEPARATOR . $filename;

        try {
            $file->move($directory, $filename);
        } catch (Throwable $e) {
            // move_uploaded_file falla entre filesystems; copiar el contenido es el plan B.
            $source = $file->getRealPath();
            if (!$source || !@copy($source, $destination)) {
                report($e);
                throw ValidationException::withMessages([
                    'imagen' => 'No se pudo guardar la imagen en el servidor. Contacta al administrador.',
                ]);
            }
        }

        return self::IMAGEN_DIR . '/' . $filename;
    }

    private function deleteImagen(?string $path): void
    {
        if (!$path) {
            return;
        }

        // Fotos antiguas se guardaron directo en public/img/paquetes.
        if (str_starts_with($path, 'img/')) {
            $fullPath = public_path($path);
            if (file_exists($fullPath)) {
                unlink($fullPath);
            }
            return;
        }

        Storage::disk('public')->delete($path);
    }
}
