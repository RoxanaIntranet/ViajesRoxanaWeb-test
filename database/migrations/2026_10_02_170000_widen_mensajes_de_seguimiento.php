<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El texto libre (con huecos y el cierre del viaje) supera 500 caracteres.
     * trazabilidad.descripcion era VARCHAR(255) y cortaba antes que la validación.
     */
    public function up(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->text('mensaje')->change();
        });

        Schema::table('trazabilidad', function (Blueprint $table) {
            $table->text('descripcion')->change();
        });
    }

    public function down(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->string('mensaje', 500)->change();
        });

        Schema::table('trazabilidad', function (Blueprint $table) {
            $table->string('descripcion')->change();
        });
    }
};
