<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('subgrupos')) {
            return;
        }

        // El select ya guarda directiva/Jefe/Colegio/director; el ENUM anterior los rechazaba.
        DB::statement("ALTER TABLE subgrupos MODIFY tipo_encargado_principal VARCHAR(50) NOT NULL");
        DB::statement("ALTER TABLE subgrupos MODIFY tipo_encargado_secundario VARCHAR(50) NULL");
    }

    public function down(): void
    {
        if (! Schema::hasTable('subgrupos')) {
            return;
        }

        DB::statement("ALTER TABLE subgrupos MODIFY tipo_encargado_principal ENUM('padre', 'madre', 'tutor_legal', 'familiar', 'otro') NOT NULL");
        DB::statement("ALTER TABLE subgrupos MODIFY tipo_encargado_secundario ENUM('padre', 'madre', 'tutor_legal', 'familiar', 'otro') NULL");
    }
};
