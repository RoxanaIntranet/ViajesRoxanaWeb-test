<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** La habitación acompaña a la plaza antes y después de la vinculación. */
    public function up(): void
    {
        Schema::table('inscripciones', function (Blueprint $table) {
            $table->string('habitacion', 40)->nullable()->after('subgrupo_id');
        });

        Schema::table('participantes', function (Blueprint $table) {
            $table->string('habitacion', 40)->nullable()->after('subgrupo_id');
        });
    }

    public function down(): void
    {
        Schema::table('inscripciones', fn (Blueprint $table) => $table->dropColumn('habitacion'));
        Schema::table('participantes', fn (Blueprint $table) => $table->dropColumn('habitacion'));
    }
};
