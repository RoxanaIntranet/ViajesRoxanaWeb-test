<?php

namespace Database\Factories;

use App\Models\Equipaje;
use App\Models\Hijo;
use Illuminate\Database\Eloquent\Factories\Factory;

class EquipajeFactory extends Factory
{
    protected $model = Equipaje::class;

    public function definition(): array
    {
        return [
            'hijo_id' => Hijo::factory(),
            'tip_maleta' => $this->faker->randomElement([Equipaje::TIPO_CABINA, Equipaje::TIPO_BODEGA]),
            'num_etiqueta' => $this->faker->optional()->regexify('[A-Z]{3}[0-9]{3}'),
            'color' => $this->faker->optional()->colorName(),
            'caracteristicas' => $this->faker->optional()->sentence(),
            'peso' => $this->faker->optional()->randomFloat(2, 1, 30),
            'images' => null,
            'images1' => null,
            'images2' => null,
            'lugar_regis' => $this->faker->optional()->city(),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (Equipaje $equipaje) {
            if ($equipaje->peso_kg !== null) {
                return;
            }

            $equipaje->peso_kg = (int) $equipaje->tip_maleta === Equipaje::TIPO_CABINA ? 8 : 23;
        });
    }
}