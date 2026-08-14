<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->text('restriccion_cultural')->nullable()->after('detalle_preferencia_alimentaria');
            $table->text('necesidades_comidas')->nullable()->after('restriccion_cultural');
        });
    }

    public function down(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->dropColumn(['restriccion_cultural', 'necesidades_comidas']);
        });
    }
};
