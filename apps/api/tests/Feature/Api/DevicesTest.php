<?php

use App\Models\DeviceAuthorization;
use App\Models\User;

function startDevice(): array
{
    return test()->postJson('/api/v1/auth/device', ['client_name' => 'VS Code', 'machine_name' => 'laptop'])->assertCreated()->json();
}

it('gives a key once, after a yes on the website', function () {
    $user = User::factory()->create();
    $device = startDevice();
    $poll = fn () => $this->postJson('/api/v1/auth/device/token', ['device_code' => $device['device_code']]);

    $poll()->assertStatus(428)->assertJson(['code' => 'authorization_pending']);
    $this->postJson('/api/v1/auth/device/approve', ['user_code' => strtolower($device['user_code']), 'approve' => true], sessionOf($user))->assertNoContent();
    $given = $poll()->assertOk()->assertJsonPath('key.name', 'VS Code, laptop');
    $this->getJson('/api/v1/me', ['X-API-Key' => $given['api_key']])->assertOk()->assertJson(['id' => $user->id]);
    $poll()->assertNotFound();
});

it('gives nothing after a no, or too late', function () {
    $session = sessionOf(User::factory()->create());
    [$refused, $late] = [startDevice(), startDevice()];

    $this->postJson('/api/v1/auth/device/approve', ['user_code' => $refused['user_code'], 'approve' => false], $session)->assertNoContent();
    $this->postJson('/api/v1/auth/device/approve', ['user_code' => $refused['user_code'], 'approve' => true], $session)->assertUnprocessable();
    $this->postJson('/api/v1/auth/device/token', ['device_code' => $refused['device_code']])->assertUnprocessable()->assertJson(['code' => 'device_denied']);

    $this->travel(11)->minutes();
    $this->postJson('/api/v1/auth/device/approve', ['user_code' => $late['user_code'], 'approve' => true], $session)->assertUnprocessable();
    $this->postJson('/api/v1/auth/device/token', ['device_code' => $late['device_code']])->assertUnprocessable()->assertJson(['code' => 'device_expired']);
});

it('deletes the old requests every day', function () {
    startDevice();
    $this->travel(2)->days();
    $recent = startDevice();
    $this->artisan('model:prune', ['--model' => [DeviceAuthorization::class]])->assertSuccessful();

    expect(DeviceAuthorization::query()->sole()->user_code)->toBe($recent['user_code']);
});
