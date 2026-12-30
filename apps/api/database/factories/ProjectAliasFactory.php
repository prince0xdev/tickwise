<?php

namespace Database\Factories;

use App\Models\Project;
use App\Models\ProjectAlias;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProjectAlias>
 */
class ProjectAliasFactory extends Factory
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
            'name' => fake()->unique()->slug(2),
            'project_id' => fn (array $attributes) => Project::factory()->create(['user_id' => $attributes['user_id']])->id,
        ];
    }
}
