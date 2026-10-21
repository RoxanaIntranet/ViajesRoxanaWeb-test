<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            $table->string('estado_maleta')->nullable();
            $table->timestamp('conformidad_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            $table->dropColumn(['estado_maleta', 'conformidad_at']);
        });
    }
};
