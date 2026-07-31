<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('participantes', function (Blueprint $table) {
            $table->dropColumn(['apoderado_dni', 'apoderado_telefono', 'apoderado_nombre']);

            $table->string('grado')->nullable()->after('fecha_nacimiento');
            $table->string('seccion')->nullable()->after('grado');
            $table->string('genero')->nullable()->after('seccion');
            $table->string('pasaporte')->nullable()->after('genero');
        });
    }

    public function down(): void
    {
        Schema::table('participantes', function (Blueprint $table) {
            $table->dropColumn(['grado', 'seccion', 'genero', 'pasaporte']);

            $table->string('apoderado_dni')->nullable()->after('fecha_nacimiento');
            $table->string('apoderado_telefono')->nullable()->after('apoderado_dni');
            $table->string('apoderado_nombre')->nullable()->after('apoderado_telefono');
        });
    }
};
