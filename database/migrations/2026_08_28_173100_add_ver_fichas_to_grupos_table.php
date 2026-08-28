<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El acceso a fichas médicas y nutricionales pasa a ser una
     * configuración del grupo, no de cada hijo.
     */
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->boolean('ver_fichas')->default(true)->after('activo');
        });
    }

    public function down(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->dropColumn('ver_fichas');
        });
    }
};
