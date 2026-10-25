<?php

namespace App\Http\Controllers;

use App\Models\Paquete;
use App\Services\ImageStorageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;
use Throwable;

class PaqueteController extends Controller
{
    private const IMAGEN_DIR = 'paquetes';

    public function __construct(private ImageStorageService $imageStorage)
    {
    }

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
        $newImagePath = $this->saveImage($request);

        if ($newImagePath === false) {
            return $this->imageNotSaved($request);
        }

        if ($newImagePath) {
            $validated['imagen'] = $newImagePath;
        } else {
            unset($validated['imagen']);
        }

        try {
            Paquete::create($validated);
        } catch (Throwable $e) {
            $this->imageStorage->delete($newImagePath);

            throw $e;
        }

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
        $newImagePath = $this->saveImage($request);
        $oldImagePath = null;

        if ($newImagePath === false) {
            return $this->imageNotSaved($request);
        }

        if ($newImagePath) {
            $oldImagePath = $paquete->imagen;
            $validated['imagen'] = $newImagePath;
        } else {
            unset($validated['imagen']);
        }

        try {
            $paquete->update($validated);
        } catch (Throwable $e) {
            $this->imageStorage->delete($newImagePath);

            throw $e;
        }

        $this->imageStorage->delete($oldImagePath);

        return Redirect::route('paquetes.index')
                      ->with('success', 'Paquete actualizado exitosamente.');
    }

    public function destroy(Paquete $paquete)
    {
        if ($paquete->grupos()->count() > 0) {
            return Redirect::back()
                          ->with('error', 'No se puede eliminar el paquete porque tiene grupos asociados.');
        }

        $this->imageStorage->delete($paquete->imagen);
        $paquete->delete();

        return Redirect::route('paquetes.index')
                      ->with('success', 'Paquete eliminado exitosamente.');
    }

    /**
     * null: no envió foto. false: no se pudo escribir en public/img/paquetes.
     */
    private function saveImage(Request $request): string|false|null
    {
        if (! $request->hasFile('imagen')) {
            return null;
        }

        try {
            return $this->imageStorage->store($request->file('imagen'), self::IMAGEN_DIR);
        } catch (Throwable $e) {
            report($e);

            return false;
        }
    }

    private function imageNotSaved(Request $request): RedirectResponse
    {
        return Redirect::back()
            ->withErrors(['imagen' => 'No se pudo guardar la imagen. La carpeta public/img/paquetes debe poder recibir archivos.'])
            ->withInput($request->except('imagen'));
    }
}
