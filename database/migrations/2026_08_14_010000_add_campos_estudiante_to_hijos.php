<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('hijos', function (Blueprint $table) {
            $table->string('genero')->nullable()->after('fecha_nacimiento');
            $table->string('pais_origen')->nullable()->after('genero');
            $table->string('celular')->nullable()->after('pais_origen');
            $table->string('grado')->nullable()->after('celular');
            $table->string('seccion')->nullable()->after('grado');
            $table->string('pasaporte')->nullable()->after('seccion');
        });
    }

    public function down(): void
    {
        Schema::table('hijos', function (Blueprint $table) {
            $table->dropColumn([
                'genero',
                'pais_origen',
                'celular',
                'grado',
                'seccion',
                'pasaporte',
            ]);
        });
    }
};
