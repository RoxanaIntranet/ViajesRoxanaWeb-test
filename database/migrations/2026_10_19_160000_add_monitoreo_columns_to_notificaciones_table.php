<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El monitoreo distingue padre, emergencia y alumno, y el subgrupo del aviso.
     * `encolado` no es `pendiente`: ese estado lo procesa el comando de Twilio.
     */
    public function up(): void
    {
        Schema::table('notificaciones', function (Blueprint $table) {
            $table->string('contexto', 40)->nullable()->after('estado');
            $table->string('destinatario', 20)->nullable()->after('contexto');
            $table->foreignId('subgrupo_id')->nullable()->after('destinatario')->constrained('subgrupos')->nullOnDelete();
            $table->json('hijos_ids')->nullable()->after('subgrupo_id');
        });

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE notificaciones MODIFY estado ENUM('pendiente', 'enviado', 'fallo', 'encolado') NOT NULL");
        }
    }

    public function down(): void
    {
        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE notificaciones MODIFY estado ENUM('pendiente', 'enviado', 'fallo') NOT NULL");
        }

        Schema::table('notificaciones', function (Blueprint $table) {
            $table->dropConstrainedForeignId('subgrupo_id');
            $table->dropColumn(['contexto', 'destinatario', 'hijos_ids']);
        });
    }
};
