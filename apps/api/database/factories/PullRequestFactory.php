<?php

namespace Database\Factories;

use App\Enums\PullRequestState;
use App\Models\PullRequest;
use App\Models\Repository;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PullRequest>
 */
class PullRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'repository_id' => Repository::factory(),
            'number' => fake()->unique()->numberBetween(1, 100000),
            'title' => fake()->sentence(),
            'state' => PullRequestState::Open,
            'url' => 'https://github.com/ada/shop/pull/1',
        ];
    }
}
