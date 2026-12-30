<?php

namespace Database\Factories;

use App\Enums\ApiScope;
use App\Models\ApiKey;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ApiKey>
 */
class ApiKeyFactory extends Factory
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
            'name' => fake()->words(2, true),
            'prefix' => 'tw_'.Str::random(6),
            'secret_hash' => hash('sha256', Str::random(40)),
            'scopes' => [ApiScope::StatsRead],
        ];
    }
}
