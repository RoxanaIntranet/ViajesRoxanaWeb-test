<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('participantes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos')->cascadeOnDelete();
            $table->foreignId('paquete_id')->constrained('paquetes')->cascadeOnDelete();
            $table->string('doc_tipo')->default('DNI');
            $table->string('doc_numero');
            $table->string('nombres');
            $table->date('fecha_nacimiento')->nullable();
            $table->string('apoderado_dni')->nullable();
            $table->string('apoderado_telefono')->nullable();
            $table->string('apoderado_nombre')->nullable();
            $table->string('estado')->default('pendiente');
            $table->foreignId('hijo_id')->nullable()->constrained('hijos')->nullOnDelete();
            $table->foreignId('usuario_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('inscripcion_id')->nullable()->constrained('inscripciones')->nullOnDelete();
            $table->timestamp('vinculado_at')->nullable();
            $table->timestamps();

            $table->unique(['grupo_id', 'doc_numero']);
            $table->index(['doc_numero', 'estado']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('participantes');
    }
};
