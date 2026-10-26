<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subgrupos', function (Blueprint $table) {
            $table->boolean('gps_activo')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('subgrupos', fn (Blueprint $table) => $table->dropColumn('gps_activo'));
    }
};
