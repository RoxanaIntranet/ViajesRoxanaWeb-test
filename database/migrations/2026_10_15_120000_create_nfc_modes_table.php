<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfc_modes', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('type', 24)->default('custom');
            $table->text('message');
            $table->string('color', 20)->default('red');
            $table->boolean('is_active')->default(false)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('activated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('nfc_mode_scans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('nfc_mode_id')->constrained('nfc_modes')->cascadeOnDelete();
            $table->foreignId('pulsera_nfc_id')->constrained('pulseras_nfc')->cascadeOnDelete();
            $table->foreignId('hijo_id')->nullable()->constrained('hijos')->nullOnDelete();
            $table->foreignId('scanned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 24)->default('queued');
            $table->unsignedTinyInteger('recipients')->default(0);
            $table->string('detail', 255)->nullable();
            $table->timestamps();

            $table->index(['nfc_mode_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nfc_mode_scans');
        Schema::dropIfExists('nfc_modes');
    }
};
