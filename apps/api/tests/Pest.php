<?php

use App\Enums\ApiScope;
use App\Models\ApiKey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature');
pest()->use(RefreshDatabase::class)->in('Feature/Api');

/**
 * What the website sends for this person.
 *
 * @return array<string, string>
 */
function sessionOf(User $user): array
{
    $token = Str::random(40);
    $user->accessTokens()->create(['token_hash' => hash('sha256', $token), 'expires_at' => now()->addDay()]);

    return ['Authorization' => "Bearer {$token}"];
}

/**
 * What an editor sends.
 *
 * @return array<string, string>
 */
function keyOf(User $user, ApiScope ...$scopes): array
{
    return ['X-API-Key' => ApiKey::issue($user, 'Test', $scopes)[1]];
}

/**
 * @param  array<string, mixed>  $more
 * @return array<string, mixed>
 */
function beat(string $instant, array $more = []): array
{
    return ['id' => (string) Str::uuid(), 'entity' => 'src/app.ts', 'type' => 'file', 'time' => strtotime("{$instant} UTC"), 'project' => 'shop', ...$more];
}
