<?php

namespace Database\Factories;

use App\Enums\IntegrationProvider;
use App\Models\Integration;
use App\Models\Repository;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Repository>
 */
class RepositoryFactory extends Factory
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
            'integration_id' => fn (array $attributes) => Integration::factory()->create(['user_id' => $attributes['user_id']])->id,
            'provider' => IntegrationProvider::Github,
            'full_name' => 'ada/'.fake()->unique()->slug(2),
            'url' => fn (array $attributes) => 'https://github.com/'.$attributes['full_name'],
        ];
    }
}
