<?php

namespace Database\Factories;

use App\Models\Leaderboard;
use App\Models\LeaderboardInvitation;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<LeaderboardInvitation>
 */
class LeaderboardInvitationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'leaderboard_id' => Leaderboard::factory(),
            'email' => fake()->unique()->safeEmail(),
            'token_hash' => hash('sha256', Str::random(40)),
            'expires_at' => now()->addWeek(),
        ];
    }
}
