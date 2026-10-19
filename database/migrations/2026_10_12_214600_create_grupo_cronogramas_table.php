<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Avisos de actividad para el celular del alumno.
     * Lista distinta de grupo_itinerarios, que alimenta el WhatsApp a padres.
     */
    public function up(): void
    {
        Schema::create('grupo_cronogramas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos')->cascadeOnDelete();
            $table->date('fecha');
            $table->time('hora');
            $table->text('mensaje');
            $table->timestamps();

            $table->index(['grupo_id', 'fecha', 'hora']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grupo_cronogramas');
    }
};
