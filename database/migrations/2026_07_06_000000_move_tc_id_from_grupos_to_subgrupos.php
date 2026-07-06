<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subgrupos', function (Blueprint $table) {
            $table->foreignId('tc_id')
                ->nullable()
                ->after('grupo_id')
                ->constrained('users')
                ->nullOnDelete();
        });

        // Copiar TC asignado al grupo hacia sus subgrupos existentes
        DB::table('subgrupos')
            ->join('grupos', 'subgrupos.grupo_id', '=', 'grupos.id')
            ->whereNotNull('grupos.tc_id')
            ->update(['subgrupos.tc_id' => DB::raw('grupos.tc_id')]);

        Schema::table('grupos', function (Blueprint $table) {
            $table->dropForeign(['tc_id']);
            $table->dropColumn('tc_id');
        });
    }

    public function down(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->foreignId('tc_id')
                ->nullable()
                ->after('paquete_id')
                ->constrained('users')
                ->nullOnDelete();
        });

        // Restaurar TC del primer subgrupo con TC asignado por grupo
        $gruposConTc = DB::table('subgrupos')
            ->select('grupo_id', DB::raw('MIN(tc_id) as tc_id'))
            ->whereNotNull('tc_id')
            ->groupBy('grupo_id')
            ->get();

        foreach ($gruposConTc as $row) {
            DB::table('grupos')
                ->where('id', $row->grupo_id)
                ->update(['tc_id' => $row->tc_id]);
        }

        Schema::table('subgrupos', function (Blueprint $table) {
            $table->dropForeign(['tc_id']);
            $table->dropColumn('tc_id');
        });
    }
};
