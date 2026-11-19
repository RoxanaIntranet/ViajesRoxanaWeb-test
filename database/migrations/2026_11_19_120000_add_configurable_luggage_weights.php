<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El grupo define los kilos. La maleta guarda el rol (1 cabina, 2 bodega)
     * y una copia de esos kilos, para que cambiar el grupo no reescriba fichas viejas.
     */
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            if (! Schema::hasColumn('grupos', 'kg_cabina')) {
                $table->unsignedTinyInteger('kg_cabina')->nullable()->after('tipo_viaje');
            }
            if (! Schema::hasColumn('grupos', 'kg_bodega')) {
                $table->unsignedTinyInteger('kg_bodega')->nullable()->after('kg_cabina');
            }
        });

        if (Schema::hasColumn('grupos', 'kg_cabina')) {
            DB::table('grupos')->whereNull('kg_cabina')->update(['kg_cabina' => 8]);
        }
        if (Schema::hasColumn('grupos', 'kg_bodega')) {
            DB::table('grupos')->whereNull('kg_bodega')->update(['kg_bodega' => 23]);
        }

        Schema::table('equipajes', function (Blueprint $table) {
            if (! Schema::hasColumn('equipajes', 'peso_kg')) {
                $table->unsignedTinyInteger('peso_kg')->nullable()->after('tip_maleta');
            }
        });

        // Los códigos viejos eran los kilos: 8 cabina y 23 bodega.
        DB::table('equipajes')->where('tip_maleta', 8)->update([
            'tip_maleta' => 1,
            'peso_kg' => 8,
        ]);
        DB::table('equipajes')->where('tip_maleta', 23)->update([
            'tip_maleta' => 2,
            'peso_kg' => 23,
        ]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('equipajes', 'tip_maleta')) {
            DB::table('equipajes')->where('tip_maleta', 1)->update(['tip_maleta' => 8]);
            DB::table('equipajes')->where('tip_maleta', 2)->update(['tip_maleta' => 23]);
        }

        Schema::table('equipajes', function (Blueprint $table) {
            if (Schema::hasColumn('equipajes', 'peso_kg')) {
                $table->dropColumn('peso_kg');
            }
        });

        Schema::table('grupos', function (Blueprint $table) {
            if (Schema::hasColumn('grupos', 'kg_bodega')) {
                $table->dropColumn('kg_bodega');
            }
            if (Schema::hasColumn('grupos', 'kg_cabina')) {
                $table->dropColumn('kg_cabina');
            }
        });
    }
};
