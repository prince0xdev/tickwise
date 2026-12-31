<?php

use App\Enums\ApiScope;
use App\Models\ApiKey;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Symfony\Component\Yaml\Yaml;

it('protects each route as the contract says', function () {
    $contract = Yaml::parseFile(base_path('../../packages/contract/openapi.yaml'));
    foreach ($contract['paths'] as $path => $methods) {
        foreach ($methods as $operation) {
            if (! isset($operation['operationId'])) {
                continue;
            }
            $schemes = array_merge(...array_map(array_keys(...), $operation['security'] ?? $contract['security'] ?? []));
            $scope = $operation['x-required-scope'] ?? null;
            $wanted = match (true) {
                $schemes === [] => '/^$/',
                $schemes === ['session'] => '/^access:session$/',
                $schemes === ['wakatimeBasic'] => '/^access:wakatime,[a-z]+:(read|write)$/',
                $scope !== null => '/^access:'.preg_quote($scope, '/').'$/',
                // MCP: a key, with a permission to read.
                default => '/^access:[a-z]+:read$/',
            };
            $access = array_filter(Route::getRoutes()->getByName($operation['operationId'])->gatherMiddleware(), fn ($name) => is_string($name) && str_starts_with($name, 'access:'));

            expect(implode($access))->toMatch($wanted, $path);
        }
    }
});

it('refuses a session or a key that has expired', function () {
    $user = User::factory()->create();
    $session = sessionOf($user);
    $key = keyOf($user, ApiScope::AccountRead);
    $this->getJson('/api/v1/me', $session)->assertOk();
    $this->getJson('/api/v1/me', $key)->assertOk();

    $user->accessTokens()->update(['expires_at' => now()->subMinute()]);
    ApiKey::query()->update(['expires_at' => now()->subMinute()]);

    $this->getJson('/api/v1/me', $session)->assertUnauthorized()->assertJson(['code' => 'unauthenticated']);
    $this->getJson('/api/v1/me', $key)->assertUnauthorized();
    $this->getJson('/api/v1/me')->assertUnauthorized();
});

it('limits a key to its permissions, and keeps the rest for the website', function () {
    $key = keyOf(User::factory()->create(), ApiScope::StatsRead);

    $this->getJson('/api/v1/stats/today', $key)->assertOk();
    $this->getJson('/api/v1/me', $key)->assertForbidden()->assertJson(['code' => 'missing_scope']);
    $this->getJson('/api/v1/api-keys', $key)->assertForbidden()->assertJson(['code' => 'session_required']);
});

it('says how long to wait after too many attempts on a password', function () {
    $user = User::factory()->create();
    for ($i = 0; $i < 10; $i++) {
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
    }

    $answer = $this->postJson('/api/v1/auth/login', ['email' => strtoupper($user->email), 'password' => 'password'])->assertTooManyRequests()->assertJson(['code' => 'too_many_requests']);
    expect((int) $answer->headers->get('Retry-After'))->toBeBetween(1, 60);
    // Another account isn't blocked, even from the same address: the website calls for everyone.
    $this->postJson('/api/v1/auth/login', ['email' => User::factory()->create()->email, 'password' => 'password'])->assertOk();
});

it('sees the address of the person only through a trusted proxy', function (?string $proxies, string $expected) {
    config(['trustedproxy.proxies' => $proxies]);
    Route::get('/address', fn (Request $request) => $request->ip());

    // The first one is written by the person, the last one by the proxy.
    $this->get('/address', ['X-Forwarded-For' => '1.1.1.1, 203.0.113.7'])->assertContent($expected);
})->with([[null, '127.0.0.1'], ['*', '203.0.113.7']]);
