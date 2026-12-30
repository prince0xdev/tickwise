<?php

use App\Enums\ApiScope;
use App\Models\ApiKey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Symfony\Component\Yaml\Yaml;

uses(RefreshDatabase::class);

/** @return array<string, string> The operations of the contract: method and path, then name. */
function contractOperations(): array
{
    $operations = [];
    foreach (Yaml::parseFile(base_path('../../packages/contract/openapi.yaml'))['paths'] as $path => $methods) {
        foreach ($methods as $method => $operation) {
            if (isset($operation['operationId'])) {
                $operations[strtoupper($method).' '.preg_replace('/\{\w+\}/', '{}', $path)] = $operation['operationId'];
            }
        }
    }

    return $operations;
}

it('has every route of the contract, and no other', function () {
    $routes = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => str_starts_with($route->uri(), 'api/'))
        ->mapWithKeys(fn ($route) => [$route->methods()[0].' '.preg_replace('/\{\w+\}/', '{}', '/'.$route->uri()) => $route->getName()])
        ->sortKeys()->all();
    $contract = contractOperations();
    ksort($contract);

    expect($routes)->toBe($contract)->and($routes)->toHaveCount(174);
});

it('answers for every route of v0.1, and says of the others that they are not written yet', function () {
    $user = User::factory()->create();
    $values = ['provider' => 'github', 'username' => 'ada', 'token' => 'abc', 'range' => 'last_7_days'];
    $versions = [];
    foreach (Yaml::parseFile(base_path('../../packages/contract/openapi.yaml'))['paths'] as $methods) {
        foreach ($methods as $operation) {
            if (isset($operation['operationId'])) {
                $versions[$operation['operationId']] = $operation['x-tickwise-version'];
            }
        }
    }
    foreach ($versions as $name => $version) {
        $route = Route::getRoutes()->getByName($name);
        $uri = preg_replace_callback('/\{(\w+)\}/', fn (array $match) => $values[$match[1]] ?? '0193f0a2-0000-7000-8000-000000000001', $route->uri());
        $isWakatime = str_contains($uri, 'wakatime/v1');
        $secret = ApiKey::issue($user, 'Test', ApiScope::cases())[1];
        // Without a body, so that nothing is created or deleted.
        $response = $name === 'deleteMe' ? $this->json('DELETE', $uri) : $this->json($route->methods()[0], $uri, [], $isWakatime ? ['Authorization' => 'Basic '.base64_encode($secret)] : sessionOf($user));

        if ($version === 'v0.1') {
            expect($response->status())->toBeLessThan(500, $uri);

            continue;
        }
        expect($response->status())->toBe(501, $uri)
            ->and($response->headers->get('Content-Type'))->toBe('application/problem+json')
            ->and($response->json())->toHaveKeys(['type', 'title', 'status', 'code', 'request_id']);
    }
});

it('returns 404 when an identifier is not a UUID', function () {
    $this->getJson('/api/v1/projects/shop')->assertNotFound()->assertHeader('Content-Type', 'application/problem+json')->assertJson(['code' => 'not_found']);
});
