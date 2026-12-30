<?php

use Illuminate\Support\Facades\Route;
use Symfony\Component\Yaml\Yaml;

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

it('says in the error format of the contract that a route is not written yet, and never breaks', function () {
    $values = ['provider' => 'github', 'username' => 'ada', 'token' => 'abc', 'range' => 'last_7_days'];
    foreach (Route::getRoutes()->getRoutes() as $route) {
        if (! str_starts_with($route->uri(), 'api/')) {
            continue;
        }
        $uri = preg_replace_callback('/\{(\w+)\}/', fn (array $match) => $values[$match[1]] ?? '0193f0a2-0000-7000-8000-000000000001', $route->uri());

        $response = $this->json($route->methods()[0], $uri);

        expect($response->status() < 500 || $response->status() === 501)->toBeTrue($uri);
        if ($response->status() !== 501) {
            continue;
        }
        expect($response->headers->get('Content-Type'))->toBe('application/problem+json')
            ->and($response->json())->toHaveKeys(['type', 'title', 'status', 'code', 'request_id']);
    }
});

it('returns 404 when an identifier is not a UUID', function () {
    $this->getJson('/api/v1/projects/shop')->assertNotFound();
});
