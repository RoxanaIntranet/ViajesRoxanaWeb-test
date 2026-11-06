<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * La respuesta conserva el nombre y el comprobante.
     * El alumno sí se puede borrar: la fila de la autorización no lo retiene.
     */
    public function up(): void
    {
        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            $table->dropForeign(['hijo_id']);
        });

        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            $table->unsignedBigInteger('hijo_id')->nullable()->change();
            $table->foreign('hijo_id')->references('id')->on('hijos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            $table->dropForeign(['hijo_id']);
        });

        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            $table->unsignedBigInteger('hijo_id')->nullable(false)->change();
            $table->foreign('hijo_id')->references('id')->on('hijos')->restrictOnDelete();
        });
    }
};
