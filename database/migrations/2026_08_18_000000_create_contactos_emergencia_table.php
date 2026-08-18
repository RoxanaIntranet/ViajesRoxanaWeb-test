<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Contactos extra del hijo (nombre, parentesco, teléfono y opt-in de avisos).
     * Son distintos del padre de la cuenta. El límite de 2 se aplica en la aplicación.
     */
    public function up(): void
    {
        Schema::create('contactos_emergencia', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hijo_id')->constrained('hijos')->cascadeOnDelete();
            $table->string('nombre', 120);
            $table->string('parentesco', 40);
            $table->string('telefono', 20);
            $table->boolean('recibe_notificaciones')->default(true);
            $table->boolean('es_principal')->default(false);
            $table->timestamps();

            $table->index(['hijo_id', 'es_principal']);
        });

        $this->copiarNumerosExistentes();
    }

    public function down(): void
    {
        Schema::dropIfExists('contactos_emergencia');
    }

    /**
     * Copia nums_emergencia que no sean el teléfono del padre (él ya recibe avisos por su cuenta).
     */
    private function copiarNumerosExistentes(): void
    {
        $userColumns = ['id', 'phone'];
        if (Schema::hasColumn('users', 'parentesco')) {
            $userColumns[] = 'parentesco';
        }

        $hijos = DB::table('hijos')->get(['id', 'user_id', 'nums_emergencia']);
        $users = DB::table('users')
            ->whereIn('id', $hijos->pluck('user_id')->unique()->filter())
            ->get($userColumns)
            ->keyBy('id');

        $now = now();

        foreach ($hijos as $hijo) {
            $numeros = $this->decodeNumeros($hijo->nums_emergencia);
            if ($numeros === []) {
                continue;
            }

            $padre = $users->get($hijo->user_id);
            $telefonoPadre = preg_replace('/\D+/', '', (string) ($padre->phone ?? '')) ?: '';
            $copiados = 0;

            foreach ($numeros as $telefono) {
                if ($copiados >= 2) {
                    break;
                }

                $telefonoLimpio = preg_replace('/\D+/', '', (string) $telefono) ?: '';
                if ($telefonoPadre !== '' && $telefonoLimpio === $telefonoPadre) {
                    continue;
                }

                DB::table('contactos_emergencia')->insert([
                    'hijo_id' => $hijo->id,
                    'nombre' => $copiados === 0 ? 'Contacto de emergencia' : 'Contacto adicional',
                    'parentesco' => 'Otros',
                    'telefono' => $telefono,
                    'recibe_notificaciones' => true,
                    'es_principal' => $copiados === 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $copiados++;
            }
        }
    }

    private function decodeNumeros(mixed $value): array
    {
        if (is_array($value)) {
            $numeros = $value;
        } elseif (is_string($value) && $value !== '') {
            $decoded = json_decode($value, true);
            $numeros = is_array($decoded) ? $decoded : [];
        } else {
            $numeros = [];
        }

        return array_values(array_filter(
            $numeros,
            fn ($numero) => filled(trim((string) $numero))
        ));
    }
};
