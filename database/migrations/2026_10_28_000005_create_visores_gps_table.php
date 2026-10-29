<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visores_gps', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 100);
            $table->string('token', 48)->unique();
            $table->enum('destino', ['subgrupo', 'grupo']);
            $table->foreignId('grupo_id')->nullable()->constrained('grupos')->nullOnDelete();
            $table->foreignId('subgrupo_id')->nullable()->constrained('subgrupos')->nullOnDelete();
            $table->string('url_origen', 1000);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['destino', 'grupo_id']);
            $table->index(['destino', 'subgrupo_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visores_gps');
    }
};
