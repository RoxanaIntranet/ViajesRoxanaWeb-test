<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->string('url_mapa_gps', 500)->nullable()->after('gps_device_id');
            $table->boolean('gps_activo')->default(true)->after('url_mapa_gps');
        });
    }

    public function down(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->dropColumn(['url_mapa_gps', 'gps_activo']);
        });
    }
};
