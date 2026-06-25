<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('hijos', function (Blueprint $table) {
            $table->unsignedTinyInteger('porcentaje_perfil')->default(0);
        });

        Schema::table('salud_fichas', function (Blueprint $table) {
            $table->unsignedTinyInteger('porcentaje_salud')->default(0);
        });

        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->unsignedTinyInteger('porcentaje_nutricion')->default(0);
        });
    
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->dropColumn('porcentaje_nutricion');
        });

        Schema::table('salud_fichas', function (Blueprint $table) {
            $table->dropColumn('porcentaje_salud');
        });

        Schema::table('hijos', function (Blueprint $table) {
            $table->dropColumn('porcentaje_perfil');
        });
    }
};
