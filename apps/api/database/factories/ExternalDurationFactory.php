<?php

namespace Database\Factories;

use App\Enums\Category;
use App\Models\ExternalDuration;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ExternalDuration>
 */
class ExternalDurationFactory extends Factory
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
            'external_id' => (string) Str::uuid(),
            'source' => 'calendar',
            'category' => Category::Meeting,
            'started_at' => now()->subHour(),
            'ended_at' => now(),
        ];
    }
}
