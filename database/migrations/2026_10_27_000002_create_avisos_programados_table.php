<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('avisos_programados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos')->cascadeOnDelete();
            $table->foreignId('subgrupo_id')->nullable()->constrained('subgrupos')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('mensaje');
            $table->string('url_mapa', 500)->nullable();
            $table->dateTime('programado_para');
            $table->string('estado', 20)->default('programado');
            $table->unsignedInteger('destinatarios_count')->default(0);
            $table->timestamp('procesado_at')->nullable();
            $table->timestamp('cancelado_at')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();

            $table->index(['estado', 'programado_para']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('avisos_programados');
    }
};
