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
            'archivo_excel' => 'required|mimes:xlsx,csv,xls'
        ]);
        Excel::import(new AlumnosImport, $request->file('archivo_excel'));
        return back()->with('success', '¡Importación masiva completada con éxito!');
    }
}