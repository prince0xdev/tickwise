<?php

namespace Database\Factories;

use App\Enums\AgentTool;
use App\Models\AiUsageEvent;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<AiUsageEvent>
 */
class AiUsageEventFactory extends Factory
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
            'client_id' => (string) Str::uuid(),
            'tool' => AgentTool::ClaudeCode,
            'occurred_at' => now(),
        ];
    }
}
