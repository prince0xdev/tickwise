<?php

namespace Database\Factories;

use App\Models\EmailVerification;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<EmailVerification>
 */
class EmailVerificationFactory extends Factory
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
            'email' => fake()->safeEmail(),
            'token_hash' => hash('sha256', Str::random(40)),
            'expires_at' => now()->addDay(),
        ];
    }
}
