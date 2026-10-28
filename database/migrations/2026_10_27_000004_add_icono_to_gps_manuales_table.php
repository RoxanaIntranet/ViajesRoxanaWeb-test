<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gps_manuales', function (Blueprint $table) {
            $table->string('icono', 30)->default('pin')->after('nombre');
        });
    }

    public function down(): void
    {
        Schema::table('gps_manuales', function (Blueprint $table) {
            $table->dropColumn('icono');
        });
    }
};
