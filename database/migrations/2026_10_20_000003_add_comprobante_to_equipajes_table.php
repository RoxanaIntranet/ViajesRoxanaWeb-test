<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            $table->boolean('tiene_comprobante')->default(false);
            $table->string('comprobante')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            $table->dropColumn(['tiene_comprobante', 'comprobante']);
        });
    }
};
