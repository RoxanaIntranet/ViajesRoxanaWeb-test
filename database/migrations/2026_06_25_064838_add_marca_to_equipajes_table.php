<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            if (!Schema::hasColumn('equipajes', 'marca')) {
                $table->string('marca', 100)->nullable()->after('caracteristicas');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('equipajes', function (Blueprint $table) {
            if (Schema::hasColumn('equipajes', 'marca')) {
                $table->dropColumn('marca');
            }
        });
    }
};
