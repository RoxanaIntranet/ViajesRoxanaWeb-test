<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            // MySQL usa este unique como índice de la FK; hay que soltarla antes.
            $table->dropForeign(['participante_id']);
        });

        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->dropUnique(['participante_id']);
        });

        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->foreign('participante_id')
                ->references('id')
                ->on('participantes')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->dropForeign(['participante_id']);
        });

        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->unique('participante_id');
        });

        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->foreign('participante_id')
                ->references('id')
                ->on('participantes')
                ->nullOnDelete();
        });
    }
};
