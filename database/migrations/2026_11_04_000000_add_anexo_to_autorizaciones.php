<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('autorizaciones', function (Blueprint $table) {
            $table->string('finalidad', 20)->default('participacion')->after('grupo_id');
            $table->string('anexo_path')->nullable()->after('si_no_autoriza');
            $table->string('anexo_nombre')->nullable()->after('anexo_path');
            $table->char('anexo_sha256', 64)->nullable()->after('anexo_nombre');
        });

        Schema::table('autorizacion_versiones', function (Blueprint $table) {
            $table->string('finalidad', 20)->default('participacion')->after('numero');
            $table->string('anexo_path')->nullable()->after('si_no_autoriza');
            $table->string('anexo_nombre')->nullable()->after('anexo_path');
            $table->char('anexo_sha256', 64)->nullable()->after('anexo_nombre');
        });

        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            // Hora en que el archivo llegó a la sesión del padre. La casilla sola no prueba que lo abrió.
            $table->timestamp('anexo_visto_at')->nullable()->after('leyo_at');
        });
    }

    public function down(): void
    {
        Schema::table('autorizacion_respuestas', function (Blueprint $table) {
            $table->dropColumn('anexo_visto_at');
        });

        Schema::table('autorizacion_versiones', function (Blueprint $table) {
            $table->dropColumn(['finalidad', 'anexo_path', 'anexo_nombre', 'anexo_sha256']);
        });

        Schema::table('autorizaciones', function (Blueprint $table) {
            $table->dropColumn(['finalidad', 'anexo_path', 'anexo_nombre', 'anexo_sha256']);
        });
    }
};
