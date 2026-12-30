<?php

namespace Database\Factories;

use App\Models\Machine;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Machine>
 */
class MachineFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'reported_name' => fake()->unique()->domainWord(),
            'name' => fn (array $attributes) => $attributes['reported_name'],
            'last_seen_at' => now(),
        ];
    }
}
