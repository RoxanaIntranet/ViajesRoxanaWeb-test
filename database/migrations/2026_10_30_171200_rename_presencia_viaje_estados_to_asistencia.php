<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * El escaneo NFC no sabe si el alumno va en el bus.
     * La lista del día pasa a asistencia: asistió, no asistió o faltó.
     */
    public function up(): void
    {
        DB::table('presencias_viaje')->where('estado', 'en_bus')->update(['estado' => 'asistio']);
        DB::table('presencias_viaje')->where('estado', 'no_viaja')->update(['estado' => 'no_asistio']);
        DB::table('presencias_viaje')->where('estado', 'bajo')->update(['estado' => 'falto']);
    }

    public function down(): void
    {
        DB::table('presencias_viaje')->where('estado', 'asistio')->update(['estado' => 'en_bus']);
        DB::table('presencias_viaje')->where('estado', 'no_asistio')->update(['estado' => 'no_viaja']);
        DB::table('presencias_viaje')->where('estado', 'falto')->update(['estado' => 'bajo']);
    }
};
