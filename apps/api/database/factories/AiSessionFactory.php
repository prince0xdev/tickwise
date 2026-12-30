<?php

namespace Database\Factories;

use App\Enums\AgentTool;
use App\Models\AiSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<AiSession>
 */
class AiSessionFactory extends Factory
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
            'tool' => AgentTool::ClaudeCode,
            'started_at' => now(),
        ];
    }
}
