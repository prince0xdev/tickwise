<?php

namespace Database\Factories;

use App\Models\ModelPrice;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ModelPrice>
 */
class ModelPriceFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'model' => fake()->unique()->slug(2),
            'input_per_million_usd' => 3,
            'output_per_million_usd' => 15,
            'effective_from' => '2026-01-01',
        ];
    }
}
