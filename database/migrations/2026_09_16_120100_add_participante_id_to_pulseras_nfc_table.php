<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            // La pulsera puede prepararse sobre el padrón antes de existir un hijo vinculado.
            $table->foreignId('participante_id')
                ->nullable()
                ->after('hijo_id')
                ->constrained('participantes')
                ->nullOnDelete();

            $table->unique('participante_id');
        });
    }

    public function down(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            $table->dropUnique(['participante_id']);
            $table->dropConstrainedForeignId('participante_id');
        });
    }
};
