<?php

namespace App\Http\Controllers;

use App\Services\GpsService;

class GpsController extends Controller
{
    public function index(GpsService $gps)
    {
        try {
            return response()->json(['devices' => $gps->devices()]);
        } catch (\Throwable) {
            return response()->json(['devices' => [], 'message' => 'GPS no disponible. Revisa las credenciales o vuelve a intentar.'], 503);
        }
    }
}
