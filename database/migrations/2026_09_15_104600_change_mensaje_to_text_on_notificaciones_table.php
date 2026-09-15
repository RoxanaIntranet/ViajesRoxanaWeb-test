<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * VARCHAR(255) truncaba mensajes NFC/trazabilidad de hasta 500 caracteres.
     */
    public function up(): void
    {
        if (! Schema::hasTable('notificaciones') || ! Schema::hasColumn('notificaciones', 'mensaje')) {
            return;
        }

        Schema::table('notificaciones', function (Blueprint $table) {
            $table->text('mensaje')->change();
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('notificaciones') || ! Schema::hasColumn('notificaciones', 'mensaje')) {
            return;
        }

        Schema::table('notificaciones', function (Blueprint $table) {
            $table->string('mensaje')->change();
        });
    }
};
