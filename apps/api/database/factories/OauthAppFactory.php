<?php

namespace Database\Factories;

use App\Models\OauthApp;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<OauthApp>
 */
class OauthAppFactory extends Factory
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
            'client_id' => Str::random(32),
            'client_secret_hash' => hash('sha256', Str::random(40)),
            'redirect_uris' => ['https://example.com/callback'],
        ];
    }
}
