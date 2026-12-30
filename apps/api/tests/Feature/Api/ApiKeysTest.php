<?php

use App\Models\ApiKey;
use App\Models\User;

it('shows a secret once, and keeps only its hash', function () {
    $session = sessionOf(User::factory()->create());
    $made = $this->postJson('/api/v1/api-keys', ['name' => 'Laptop', 'scopes' => ['account:read']], $session)->assertCreated();

    expect($made['secret'])->toStartWith('tw_')->and($made['wakatime_url'])->toBeNull()->and(ApiKey::query()->sole()->secret_hash)->toBe(hash('sha256', $made['secret']));
    expect($this->getJson('/api/v1/api-keys', $session)->assertJsonPath('data.0.name', 'Laptop')->getContent())->not->toContain($made['secret']);
    $this->getJson('/api/v1/me', ['X-API-Key' => $made['secret']])->assertOk();
    expect(ApiKey::query()->sole()->last_used_at)->not->toBeNull();
});

it('refuses a key without a known permission, or already expired', function (array $body) {
    $this->postJson('/api/v1/api-keys', ['name' => 'No', 'scopes' => ['stats:read'], ...$body], sessionOf(User::factory()->create()))->assertUnprocessable();
})->with([[['scopes' => []]], [['scopes' => ['everything']]], [['expires_at' => '2020-01-01T00:00:00Z']], [['format' => 'other']]]);

it('revokes a key, but not the one of someone else', function () {
    $user = User::factory()->create();
    $key = ApiKey::factory()->for($user)->create();

    $this->deleteJson("/api/v1/api-keys/{$key->id}", [], sessionOf(User::factory()->create()))->assertNotFound();
    $this->deleteJson("/api/v1/api-keys/{$key->id}", [], sessionOf($user))->assertNoContent();
    expect(ApiKey::query()->count())->toBe(0);
});

it('gives the same answer to the same Idempotency-Key, without a second key', function () {
    $user = User::factory()->create();
    $headers = [...sessionOf($user), 'Idempotency-Key' => 'once'];
    $body = ['name' => 'Laptop', 'scopes' => ['stats:read']];

    $first = $this->postJson('/api/v1/api-keys', $body, $headers)->assertCreated();
    $this->postJson('/api/v1/api-keys', $body, $headers)->assertCreated()->assertExactJson($first->json());
    expect($user->apiKeys()->count())->toBe(1);

    $this->postJson('/api/v1/api-keys', [...$body, 'name' => 'Other'], $headers)->assertUnprocessable()->assertJson(['code' => 'idempotency_key_reused']);
    // The same word from someone else is another request.
    $this->postJson('/api/v1/api-keys', $body, [...sessionOf(User::factory()->create()), 'Idempotency-Key' => 'once'])->assertCreated();
    expect(ApiKey::query()->count())->toBe(2);
});
