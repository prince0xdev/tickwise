<?php

namespace Database\Factories;

use App\Enums\ApiScope;
use App\Models\OauthApp;
use App\Models\OauthRequest;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<OauthRequest>
 */
class OauthRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'oauth_app_id' => OauthApp::factory(),
            'redirect_uri' => 'https://example.com/callback',
            'scopes' => [ApiScope::StatsRead],
            'code_challenge' => Str::random(43),
            'expires_at' => now()->addMinutes(10),
        ];
    }
}
