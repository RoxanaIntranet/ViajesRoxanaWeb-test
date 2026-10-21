<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->string('imagen')->nullable()->after('nombre');
        });

        Schema::table('nfc_modes', function (Blueprint $table) {
            $table->unsignedInteger('sort_order')->default(0)->after('visibility');
        });

        DB::table('nfc_modes')->orderBy('id')->get(['id'])->values()->each(
            fn ($mode, $index) => DB::table('nfc_modes')->where('id', $mode->id)->update(['sort_order' => $index + 1])
        );
    }

    public function down(): void
    {
        Schema::table('nfc_modes', fn (Blueprint $table) => $table->dropColumn('sort_order'));
        Schema::table('grupos', fn (Blueprint $table) => $table->dropColumn('imagen'));
    }
};
