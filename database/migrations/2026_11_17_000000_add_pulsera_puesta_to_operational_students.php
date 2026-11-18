<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['inscripciones', 'participantes'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->boolean('pulsera_puesta')->default(false)->after('habitacion');
                $table->timestamp('pulsera_puesta_at')->nullable()->after('pulsera_puesta');
            });
        }
    }

    public function down(): void
    {
        foreach (['inscripciones', 'participantes'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropColumn(['pulsera_puesta', 'pulsera_puesta_at']);
            });
        }
    }
};
