<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('subgrupos')) {
            return;
        }

        Schema::table('subgrupos', function (Blueprint $table) {
            if (! Schema::hasColumn('subgrupos', 'url_mapa')) {
                // Enlace de seguimiento GPS (Traccar/sharing) propio de cada subgrupo.
                $table->string('url_mapa', 500)->nullable()->after('observaciones');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('subgrupos') || ! Schema::hasColumn('subgrupos', 'url_mapa')) {
            return;
        }

        Schema::table('subgrupos', function (Blueprint $table) {
            $table->dropColumn('url_mapa');
        });
    }
};
