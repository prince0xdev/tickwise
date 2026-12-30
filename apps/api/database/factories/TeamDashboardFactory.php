<?php

namespace Database\Factories;

use App\Models\Team;
use App\Models\TeamDashboard;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TeamDashboard>
 */
class TeamDashboardFactory extends Factory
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
            'name' => fake()->words(2, true),
        ];
    }
}
