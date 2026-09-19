<?php

namespace Database\Factories;

use App\Models\PulseraNfc;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class PulseraNfcFactory extends Factory
{
    protected $model = PulseraNfc::class;

    public function definition(): array
    {
        return [
            'hijo_id' => null,
            'nombre' => 'Correa',
            'token' => strtoupper(str_replace('-', '', (string) Str::uuid())),
            'tipo' => PulseraNfc::TIPO_ALUMNO,
            'estado' => PulseraNfc::ESTADO_DISPONIBLE,
        ];
    }

    public function asignada(): static
    {
        return $this->state(fn () => [
            'estado' => PulseraNfc::ESTADO_ASIGNADA,
        ]);
    }
}
