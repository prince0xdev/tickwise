<?php

namespace Database\Factories;

use App\Enums\Category;
use App\Models\Duration;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Duration>
 */
class DurationFactory extends Factory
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
            'start_time' => now()->subHour()->getTimestamp(),
            'end_time' => now()->getTimestamp(),
            'category' => Category::Coding,
        ];
    }
}
