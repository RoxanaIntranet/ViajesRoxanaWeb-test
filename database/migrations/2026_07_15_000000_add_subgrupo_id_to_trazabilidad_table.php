<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trazabilidad', function (Blueprint $table) {
            $table->foreignId('subgrupo_id')
                ->nullable()
                ->after('grupo_id')
                ->constrained('subgrupos')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('trazabilidad', function (Blueprint $table) {
            $table->dropForeign(['subgrupo_id']);
            $table->dropColumn('subgrupo_id');
        });
    }
};
