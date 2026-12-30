<?php

namespace Database\Factories;

use App\Enums\AgentTool;
use App\Models\AgentCounter;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<AgentCounter>
 */
class AgentCounterFactory extends Factory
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
            'tool' => AgentTool::Copilot,
            'process' => (string) Str::uuid(),
            'totals' => ['lines' => 0],
        ];
    }
}
