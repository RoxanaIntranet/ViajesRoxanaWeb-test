<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('autorizaciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos')->restrictOnDelete();
            $table->string('titulo', 80);
            $table->text('detalle');
            $table->string('si_no_autoriza', 280)->default('');
            $table->dateTime('fecha_limite')->nullable();
            $table->string('estado', 20)->default('borrador');
            $table->unsignedInteger('version_actual')->default(1);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['grupo_id', 'estado']);
        });

        Schema::create('autorizacion_subgrupo', function (Blueprint $table) {
            $table->foreignId('autorizacion_id')->constrained('autorizaciones')->cascadeOnDelete();
            $table->foreignId('subgrupo_id')->constrained('subgrupos')->cascadeOnDelete();
            $table->primary(['autorizacion_id', 'subgrupo_id']);
        });

        Schema::create('autorizacion_versiones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('autorizacion_id')->constrained('autorizaciones')->cascadeOnDelete();
            $table->unsignedInteger('numero');
            $table->string('titulo', 80);
            $table->text('detalle');
            $table->string('si_no_autoriza', 280)->default('');
            $table->char('contenido_hash', 64);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['autorizacion_id', 'numero']);
        });

        Schema::create('autorizacion_respuestas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('autorizacion_id')->constrained('autorizaciones')->cascadeOnDelete();
            $table->foreignId('autorizacion_version_id')->constrained('autorizacion_versiones')->cascadeOnDelete();
            $table->foreignId('hijo_id')->constrained('hijos')->restrictOnDelete();
            $table->foreignId('inscripcion_id')->nullable()->constrained('inscripciones')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('nombre_hijo');
            $table->string('documento_hijo')->nullable();
            $table->string('nombre_padre')->nullable();
            $table->string('parentesco')->nullable();
            $table->string('estado', 20)->default('pendiente');
            $table->timestamp('leyo_at')->nullable();
            $table->timestamp('confirmado_at')->nullable();
            $table->string('canal', 20)->nullable();
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->string('pdf_path')->nullable();
            $table->string('codigo', 20)->unique();
            $table->timestamp('aviso_enviado_at')->nullable();
            $table->timestamps();

            $table->unique(['autorizacion_version_id', 'hijo_id']);
            $table->index(['autorizacion_id', 'estado']);
        });

        Schema::create('autorizacion_otps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('autorizacion_respuesta_id')->constrained('autorizacion_respuestas')->cascadeOnDelete();
            $table->string('code_hash');
            $table->string('channel', 20);
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('autorizacion_otps');
        Schema::dropIfExists('autorizacion_respuestas');
        Schema::dropIfExists('autorizacion_versiones');
        Schema::dropIfExists('autorizacion_subgrupo');
        Schema::dropIfExists('autorizaciones');
    }
};
