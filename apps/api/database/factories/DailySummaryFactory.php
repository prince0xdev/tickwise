<?php

namespace Database\Factories;

use App\Models\DailySummary;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DailySummary>
 */
class DailySummaryFactory extends Factory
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
            'date' => now()->toDateString(),
            'dimension' => 'language',
            'value' => 'PHP',
            'human_seconds' => 60,
        ];
    }
}
