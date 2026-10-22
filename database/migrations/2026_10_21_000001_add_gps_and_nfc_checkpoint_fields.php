<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grupos', function (Blueprint $table) {
            $table->unsignedBigInteger('gps_device_id')->nullable();
        });
        Schema::table('nfc_modes', function (Blueprint $table) {
            $table->string('visibility', 16)->default('internal');
        });
        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->foreignId('grupo_id')->nullable()->constrained('grupos')->nullOnDelete();
            $table->string('visibility', 16)->default('internal');
            $table->string('checkpoint_name')->nullable();
            $table->index(['hijo_id', 'grupo_id', 'visibility']);
        });
    }

    public function down(): void
    {
        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->dropIndex(['hijo_id', 'grupo_id', 'visibility']);
            $table->dropConstrainedForeignId('grupo_id');
            $table->dropColumn(['visibility', 'checkpoint_name']);
        });
        Schema::table('nfc_modes', fn (Blueprint $table) => $table->dropColumn('visibility'));
        Schema::table('grupos', fn (Blueprint $table) => $table->dropColumn('gps_device_id'));
    }
};
