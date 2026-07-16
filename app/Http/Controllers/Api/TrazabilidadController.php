<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Trazabilidad;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrazabilidadController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Trazabilidad::with(['hijo', 'grupo', 'subgrupo']);

        if ($request->filled('grupo_id')) {
            $query->where('grupo_id', $request->grupo_id);
        }

        if ($request->filled('subgrupo_id')) {
            $query->where('subgrupo_id', $request->subgrupo_id);
        }

        if ($request->filled('hijo_id')) {
            $query->where('hijo_id', $request->hijo_id);
        }

        $trazabilidades = $query->orderByDesc('created_at')->get();

        return response()->json([
            'success' => true,
            'data' => $trazabilidades,
        ]);
    }

    public function show(Trazabilidad $trazabilidad): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $trazabilidad->load(['hijo', 'grupo', 'subgrupo']),
        ]);
    }
}
