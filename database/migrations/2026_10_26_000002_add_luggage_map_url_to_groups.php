<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->string('url_mapa_equipaje', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('grupos', fn (Blueprint $table) => $table->dropColumn('url_mapa_equipaje'));
    }
};
