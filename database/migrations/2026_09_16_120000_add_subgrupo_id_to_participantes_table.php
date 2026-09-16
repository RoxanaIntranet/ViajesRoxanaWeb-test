<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('participantes', function (Blueprint $table) {
            // Permite organizar la plaza antes de que el padre vincule al estudiante.
            $table->foreignId('subgrupo_id')
                ->nullable()
                ->after('paquete_id')
                ->constrained('subgrupos')
                ->nullOnDelete();

            $table->index(['grupo_id', 'subgrupo_id', 'estado']);
        });
    }

    public function down(): void
    {
        Schema::table('participantes', function (Blueprint $table) {
            $table->dropIndex(['grupo_id', 'subgrupo_id', 'estado']);
            $table->dropConstrainedForeignId('subgrupo_id');
        });
    }
};
