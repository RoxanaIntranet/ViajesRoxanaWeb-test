<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            if (!Schema::hasColumn('pulseras_nfc', 'tipo')) {
                $table->tinyInteger('tipo')
                    ->default(1)
                    ->after('hijo_id')
                    ->comment('1=alumno, 2=maleta');
            }

            if (!Schema::hasColumn('pulseras_nfc', 'equipaje_id')) {
                $table->foreignId('equipaje_id')
                    ->nullable()
                    ->after('tipo')
                    ->constrained('equipajes')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('pulseras_nfc', function (Blueprint $table) {
            if (Schema::hasColumn('pulseras_nfc', 'equipaje_id')) {
                $table->dropConstrainedForeignId('equipaje_id');
            }

            if (Schema::hasColumn('pulseras_nfc', 'tipo')) {
                $table->dropColumn('tipo');
            }
        });
    }
};
