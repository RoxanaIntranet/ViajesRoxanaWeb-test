<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * La plantilla fija (saludo, hijo y mapa) no depende de la visibilidad.
     * Un comunicado se guarda con usar_plantilla = false para salir tal cual.
     * Los mensajes ya cargados siguen con la plantilla.
     */
    public function up(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->boolean('usar_plantilla')->default(true)->after('visibility');
        });
    }

    public function down(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->dropColumn('usar_plantilla');
        });
    }
};
