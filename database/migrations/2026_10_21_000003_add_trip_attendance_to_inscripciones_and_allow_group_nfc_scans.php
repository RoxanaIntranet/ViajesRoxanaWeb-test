<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('inscripciones', function (Blueprint $table) {
            $table->string('trip_attendance_status', 24)->default('attending')->after('confirmado');
            $table->timestamp('trip_absent_at')->nullable()->after('trip_attendance_status');
            $table->index(['grupo_id', 'trip_attendance_status']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->dropForeign(['pulsera_nfc_id']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->unsignedBigInteger('pulsera_nfc_id')->nullable()->change();
            $table->foreign('pulsera_nfc_id')->references('id')->on('pulseras_nfc')->cascadeOnDelete();
            $table->index(['nfc_mode_id', 'hijo_id', 'grupo_id', 'status'], 'nfc_mode_child_group_status_idx');
        });
    }

    public function down(): void
    {
        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->dropIndex('nfc_mode_child_group_status_idx');
            $table->dropForeign(['pulsera_nfc_id']);
        });

        Schema::table('nfc_mode_scans', function (Blueprint $table) {
            $table->unsignedBigInteger('pulsera_nfc_id')->nullable(false)->change();
            $table->foreign('pulsera_nfc_id')->references('id')->on('pulseras_nfc')->cascadeOnDelete();
        });

        Schema::table('inscripciones', function (Blueprint $table) {
            $table->dropIndex(['grupo_id', 'trip_attendance_status']);
            $table->dropColumn(['trip_attendance_status', 'trip_absent_at']);
        });
    }
};
