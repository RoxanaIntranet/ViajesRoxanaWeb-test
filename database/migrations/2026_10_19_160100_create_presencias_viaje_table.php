<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Presencia del día en un subgrupo. Sin fila, el alumno sigue sin confirmar.
     * Al día siguiente no hay fila nueva: la lista vuelve a empezar sola.
     */
    public function up(): void
    {
        Schema::create('presencias_viaje', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subgrupo_id')->constrained('subgrupos')->cascadeOnDelete();
            $table->foreignId('hijo_id')->nullable()->constrained('hijos')->cascadeOnDelete();
            $table->foreignId('participante_id')->nullable()->constrained('participantes')->cascadeOnDelete();
            $table->date('fecha');
            $table->string('estado', 20);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['subgrupo_id', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('presencias_viaje');
    }
};
