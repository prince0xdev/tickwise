<?php

namespace Database\Factories;

use App\Enums\ApiScope;
use App\Models\OauthApp;
use App\Models\OauthGrant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OauthGrant>
 */
class OauthGrantFactory extends Factory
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
            'oauth_app_id' => OauthApp::factory(),
            'scopes' => [ApiScope::StatsRead],
        ];
    }
}
