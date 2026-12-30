<?php

namespace Database\Factories;

use App\Enums\HeartbeatType;
use App\Models\Heartbeat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Heartbeat>
 */
class HeartbeatFactory extends Factory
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
            'time' => now()->getTimestamp(),
            'entity' => 'src/app.ts',
            'type' => HeartbeatType::File,
        ];
    }
}
