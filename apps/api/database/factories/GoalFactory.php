<?php

namespace Database\Factories;

use App\Enums\GoalDirection;
use App\Enums\GoalMetric;
use App\Enums\GoalPeriod;
use App\Models\Goal;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Goal>
 */
class GoalFactory extends Factory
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
            'title' => fake()->words(2, true),
            'metric' => GoalMetric::HumanTime,
            'direction' => GoalDirection::AtLeast,
            'target' => 3600,
            'period' => GoalPeriod::Day,
        ];
    }
}
