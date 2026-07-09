<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pulseras_nfc', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hijo_id')->nullable()->constrained('hijos')->nullOnDelete();
            $table->string('nombre');
            $table->string('token')->unique();
            // 1=Disponible, 2=Asignada, 3=Perdida, 4=Bloqueada, 5=Dañada
            $table->tinyInteger('estado')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pulseras_nfc');
    }
};
