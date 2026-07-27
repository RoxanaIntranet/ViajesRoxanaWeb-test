<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pagos', function (Blueprint $table) {
            $table->foreignId('proveedor_id')->nullable()->after('grupo_id')->constrained('proveedores');
            $table->foreignId('usuario_asignado_id')->nullable()->after('proveedor_id')->constrained('users')->nullOnDelete();
            $table->string('nombre_banco')->nullable()->after('observaciones');
            $table->string('voucher_path')->nullable()->after('nombre_banco');
        });

        if (Schema::hasColumn('pagos', 'nombre_proveedor')) {
            $pagos = DB::table('pagos')->get(['id', 'tipo_proveedor', 'nombre_proveedor']);

            foreach ($pagos as $pago) {
                $proveedorId = DB::table('proveedores')
                    ->where('nombre', $pago->nombre_proveedor)
                    ->where('tipo', $pago->tipo_proveedor)
                    ->value('id');

                if (!$proveedorId) {
                    $proveedorId = DB::table('proveedores')->insertGetId([
                        'nombre' => $pago->nombre_proveedor,
                        'tipo' => $pago->tipo_proveedor,
                        'activo' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                DB::table('pagos')->where('id', $pago->id)->update(['proveedor_id' => $proveedorId]);
            }

            Schema::table('pagos', function (Blueprint $table) {
                $table->dropColumn(['tipo_proveedor', 'nombre_proveedor']);
            });
        }
    }

    public function down(): void
    {
        Schema::table('pagos', function (Blueprint $table) {
            $table->string('tipo_proveedor', 20)->after('grupo_id');
            $table->string('nombre_proveedor')->after('tipo_proveedor');
        });

        $pagos = DB::table('pagos')
            ->join('proveedores', 'proveedores.id', '=', 'pagos.proveedor_id')
            ->get(['pagos.id as pago_id', 'proveedores.nombre', 'proveedores.tipo']);

        foreach ($pagos as $pago) {
            DB::table('pagos')->where('id', $pago->pago_id)->update([
                'nombre_proveedor' => $pago->nombre,
                'tipo_proveedor' => $pago->tipo,
            ]);
        }

        Schema::table('pagos', function (Blueprint $table) {
            $table->dropConstrainedForeignId('proveedor_id');
            $table->dropConstrainedForeignId('usuario_asignado_id');
            $table->dropColumn(['nombre_banco', 'voucher_path']);
        });
    }
};
