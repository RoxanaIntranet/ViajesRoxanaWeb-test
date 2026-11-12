<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfc_envios_programados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos')->cascadeOnDelete();
            $table->foreignId('grupo_itinerario_id')->constrained('grupo_itinerarios')->cascadeOnDelete();
            $table->string('visibility', 20);
            $table->string('alcance', 20);
            $table->json('subgrupo_ids');
            $table->dateTime('programado_para');
            $table->string('estado', 20)->default('programado');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('enviados')->default(0);
            $table->unsignedInteger('duplicados')->default(0);
            $table->unsignedInteger('ausentes')->default(0);
            $table->unsignedInteger('omitidos')->default(0);
            $table->text('error')->nullable();
            $table->timestamp('procesado_at')->nullable();
            $table->timestamp('cancelado_at')->nullable();
            $table->timestamps();

            $table->index(['estado', 'programado_para']);
        });

        Schema::dropIfExists('avisos_programados');
    }

    public function down(): void
    {
        Schema::dropIfExists('nfc_envios_programados');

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
};
