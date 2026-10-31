<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Un subgrupo tiene como máximo un aviso vivo.
     * El texto sigue en el itinerario del grupo; aquí solo se recuerda cuál está encendido.
     */
    public function up(): void
    {
        Schema::create('nfc_avisos_subgrupo', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subgrupo_id')->unique()->constrained('subgrupos')->cascadeOnDelete();
            $table->foreignId('grupo_id')->constrained('grupos')->cascadeOnDelete();
            $table->foreignId('grupo_itinerario_id')->constrained('grupo_itinerarios')->cascadeOnDelete();
            $table->string('visibility', 16)->default('child');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['grupo_id', 'grupo_itinerario_id']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->dropForeign(['nfc_mode_id']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->unsignedBigInteger('nfc_mode_id')->nullable()->change();
            $table->foreign('nfc_mode_id')->references('id')->on('nfc_modes')->cascadeOnDelete();
            $table->foreignId('grupo_itinerario_id')->nullable()->after('nfc_mode_id')
                ->constrained('grupo_itinerarios')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->dropConstrainedForeignId('grupo_itinerario_id');
            $table->dropForeign(['nfc_mode_id']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->unsignedBigInteger('nfc_mode_id')->nullable(false)->change();
            $table->foreign('nfc_mode_id')->references('id')->on('nfc_modes')->cascadeOnDelete();
        });

        Schema::dropIfExists('nfc_avisos_subgrupo');
    }
};
