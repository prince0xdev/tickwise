<?php

use App\Jobs\RecalculateTime;
use App\Models\User;
use App\Services\TimeZones;
use Illuminate\Support\Facades\Queue;

it('gives the settings of a new account, then keeps the changes', function () {
    $session = sessionOf(User::factory()->create());

    $this->getJson('/api/v1/me/settings', $session)->assertOk()->assertExactJson(['timezone' => 'UTC', 'locale' => 'en', 'idle_timeout_minutes' => 15, 'week_start' => 'monday', 'currency' => 'USD']);
    $this->patchJson('/api/v1/me/settings', ['timezone' => 'Asia/Tokyo', 'currency' => 'EUR'], $session)->assertOk();
    $this->getJson('/api/v1/me/settings', $session)->assertJson(['timezone' => 'Asia/Tokyo', 'currency' => 'EUR', 'idle_timeout_minutes' => 15]);
});

it('accepts the former names browsers still give, on every system', function () {
    $session = sessionOf(User::factory()->create());

    $this->patchJson('/api/v1/me/settings', ['timezone' => 'Asia/Calcutta'], $session)->assertOk()->assertJson(['timezone' => 'Asia/Kolkata']);
    expect(array_diff(TimeZones::RENAMED, DateTimeZone::listIdentifiers()))->toBe([]);
});

it('refuses impossible settings', function (array $body) {
    $this->patchJson('/api/v1/me/settings', $body, sessionOf(User::factory()->create()))->assertUnprocessable();
})->with([[['idle_timeout_minutes' => 0]], [['idle_timeout_minutes' => 61]], [['timezone' => 'Mars/Base']], [['locale' => 'de']], [['currency' => 'euro']]]);

it('counts the time again only when a setting changes it', function () {
    Queue::fake();
    $session = sessionOf(User::factory()->create());

    $this->patchJson('/api/v1/me/settings', ['currency' => 'EUR', 'idle_timeout_minutes' => 15], $session)->assertOk();
    Queue::assertNothingPushed();
    $this->patchJson('/api/v1/me/settings', ['idle_timeout_minutes' => 10], $session)->assertOk();
    Queue::assertPushed(RecalculateTime::class, fn (RecalculateTime $job) => $job->spans === null);
});

it('keeps the masking choices', function () {
    $session = sessionOf(User::factory()->create());

    $this->patchJson('/api/v1/me/privacy', ['hide_file_names' => true, 'exclude' => ['secret/**']], $session)->assertOk();
    $this->getJson('/api/v1/me/privacy', $session)->assertExactJson([
        'hide_file_names' => true, 'hide_folder_names' => false, 'hide_branch_names' => false, 'hide_project_names' => false, 'include' => [], 'exclude' => ['secret/**'],
    ]);
    $this->patchJson('/api/v1/me/privacy', ['exclude' => []], $session)->assertOk()->assertJson(['exclude' => [], 'hide_file_names' => true]);
});
