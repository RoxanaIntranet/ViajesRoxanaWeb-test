<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->text('indicaciones_reaccion')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->dropColumn('indicaciones_reaccion');
        });
    }
};
