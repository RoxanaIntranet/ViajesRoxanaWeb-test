<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('equipajes', 'tip_maleta')) {
            return;
        }

        Schema::table('equipajes', function (Blueprint $table) {
            $table->unsignedTinyInteger('tip_maleta_num')->nullable()->after('hijo_id');
        });

        DB::table('equipajes')->where('tip_maleta', 'Maleta de 8 kg')->update(['tip_maleta_num' => 8]);
        DB::table('equipajes')->where('tip_maleta', 'Maleta de 23 kg')->update(['tip_maleta_num' => 23]);

        Schema::table('equipajes', function (Blueprint $table) {
            $table->dropColumn('tip_maleta');
        });

        Schema::table('equipajes', function (Blueprint $table) {
            $table->renameColumn('tip_maleta_num', 'tip_maleta');
        });
    }

    public function down(): void
    {
        if (! Schema::hasColumn('equipajes', 'tip_maleta')) {
            return;
        }

        Schema::table('equipajes', function (Blueprint $table) {
            $table->string('tip_maleta_txt')->nullable()->after('hijo_id');
        });

        DB::table('equipajes')->where('tip_maleta', 8)->update(['tip_maleta_txt' => 'Maleta de 8 kg']);
        DB::table('equipajes')->where('tip_maleta', 23)->update(['tip_maleta_txt' => 'Maleta de 23 kg']);

        Schema::table('equipajes', function (Blueprint $table) {
            $table->dropColumn('tip_maleta');
        });

        Schema::table('equipajes', function (Blueprint $table) {
            $table->renameColumn('tip_maleta_txt', 'tip_maleta');
        });
    }
};
