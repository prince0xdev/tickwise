<?php

namespace Database\Factories;

use App\Models\AiBudget;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiBudget>
 */
class AiBudgetFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'monthly_limit_usd' => 100,
        ];
    }
}
