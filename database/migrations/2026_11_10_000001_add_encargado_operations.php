<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subgrupos', function (Blueprint $table) {
            $table->foreignId('encargado_id')->nullable()->constrained('users')->nullOnDelete();
        });
        Schema::create('encargado_registros', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subgrupo_id')->constrained()->cascadeOnDelete();
            $table->foreignId('usuario_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('inscripcion_id')->nullable()->constrained('inscripciones')->cascadeOnDelete();
            $table->foreignId('participante_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('actividad_id')->nullable()->constrained('grupo_itinerarios')->nullOnDelete();
            $table->string('alumno');
            $table->string('estado', 30);
            $table->text('observacion')->nullable();
            $table->timestamps();
            $table->index(['subgrupo_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('encargado_registros');
        Schema::table('subgrupos', fn (Blueprint $table) => $table->dropConstrainedForeignId('encargado_id'));
    }
};
