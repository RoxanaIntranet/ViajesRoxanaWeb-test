<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('equipajes', fn (Blueprint $table) => $table->timestamp('resumen_confirmado_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('equipajes', fn (Blueprint $table) => $table->dropColumn('resumen_confirmado_at'));
    }
};
