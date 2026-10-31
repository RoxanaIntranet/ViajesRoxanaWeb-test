<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El título es lo que ve el padre en su itinerario.
     * El mensaje sigue siendo el WhatsApp, que es demasiado largo para esa lista.
     */
    public function up(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->string('titulo', 80)->nullable()->after('hora');
            $table->string('visibility', 16)->default('child')->after('mensaje');
        });

        DB::table('grupo_itinerarios')->orderBy('id')->lazyById()->each(function ($fila) {
            $texto = trim(preg_replace('/\s+/', ' ', (string) $fila->mensaje) ?? '');
            if (mb_strlen($texto) > 80) {
                $texto = mb_substr($texto, 0, 77).'…';
            }

            DB::table('grupo_itinerarios')->where('id', $fila->id)->update([
                'titulo' => $texto !== '' ? $texto : 'Aviso',
            ]);
        });
    }

    public function down(): void
    {
        Schema::table('grupo_itinerarios', function (Blueprint $table) {
            $table->dropColumn(['titulo', 'visibility']);
        });
    }
};
