<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pagos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('grupo_id')->constrained('grupos');
            $table->string('tipo_proveedor', 20);
            $table->string('nombre_proveedor');
            $table->unsignedInteger('numero_cuota');
            $table->string('prioridad', 20)->default('baja');
            // 1=Pagado, 2=No pagado
            $table->tinyInteger('estado')->default(2);
            $table->decimal('monto', 12, 2);
            $table->string('moneda', 10)->default('PEN');
            $table->date('fecha_vencimiento');
            $table->text('observaciones')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos');
    }
};
