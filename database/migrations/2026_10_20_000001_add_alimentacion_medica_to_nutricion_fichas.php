<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->string('alimentacion_medica', 3)->nullable();
            $table->text('indicaciones_alimentarias')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('nutricion_fichas', function (Blueprint $table) {
            $table->dropColumn(['alimentacion_medica', 'indicaciones_alimentarias']);
        });
    }
};
