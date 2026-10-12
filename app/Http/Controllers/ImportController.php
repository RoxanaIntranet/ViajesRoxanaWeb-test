<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Imports\AlumnosImport;
use Maatwebsite\Excel\Facades\Excel;

class ImportController extends Controller
{
    public function importar(Request $request)
    {
        set_time_limit(300);
        
        $request->validate([
            'archivo' => 'required|mimes:xlsx,csv,xls',
            'grupo_id' => 'required|exists:grupos,id'
        ]);

        // Le inyectamos el ID del grupo a la clase de importación
        Excel::import(new AlumnosImport($request->grupo_id), $request->file('archivo'));
        
        return back()->with('success', '¡Importación masiva completada con éxito!');
    }
}