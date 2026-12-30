<?php

namespace Database\Factories;

use App\Models\Commit;
use App\Models\Repository;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Commit>
 */
class CommitFactory extends Factory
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
            'sha' => fake()->unique()->sha1(),
            'message' => fake()->sentence(),
            'author' => 'Ada',
            'committed_at' => now(),
        ];
    }
}
