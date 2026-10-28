<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gps_manuales', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 100);
            $table->string('token', 48)->unique();
            $table->decimal('latitud', 10, 7);
            $table->decimal('longitud', 10, 7);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gps_manuales');
    }
};
