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
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedTinyInteger('parentesco')
                ->nullable()
                ->after('dni')
                ->comment('1=Padre, 2=Madre, 3=Apoderado, 4=Tutor(a), 5=Abuelo(a), 6=Abuela, 7=Tío(a), 8=Tía, 9=Hermano(a), 10=Hermana, 11=Otro');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('parentesco');
        });
    }
};
