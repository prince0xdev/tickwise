<?php

use App\Enums\ApiScope;
use App\Enums\KeyFormat;
use App\Models\ApiKey;
use App\Models\Heartbeat;
use App\Models\User;
use App\Services\WakatimeHeartbeat;

beforeEach(function () {
    $this->user = User::factory()->create();
    $secret = ApiKey::issue($this->user, 'Vim', [ApiScope::HeartbeatsWrite, ApiScope::StatsRead], KeyFormat::Wakatime)[1];
    $this->key = ['Authorization' => 'Basic '.base64_encode($secret)];
    $this->url = '/api/wakatime/v1/users/current';
});

it('makes a key these tools accept', function () {
    $made = $this->postJson('/api/v1/api-keys', ['name' => 'Vim', 'scopes' => ['heartbeats:write'], 'format' => 'wakatime'], sessionOf($this->user))->assertCreated();

    expect($made['secret'])->toMatch('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/')->and($made['wakatime_url'])->toEndWith('/api/wakatime/v1');
    foreach ([$made['secret'], "{$made['secret']}:"] as $secret) {
        $this->postJson("{$this->url}/heartbeats", ['entity' => 'a.go', 'type' => 'file', 'time' => 1767089123], ['Authorization' => 'Basic '.base64_encode($secret)])->assertAccepted();
    }
    expect(Heartbeat::query()->count())->toBe(1);
});

it('reads a heartbeat as packages/core does', function () {
    $read = app(WakatimeHeartbeat::class)->read([
        'entity' => '/home/ada/main.go', 'type' => 'file', 'time' => 1767089123.5071, 'category' => 'writing tests', 'project' => 'shop', 'is_write' => true,
        'lineno' => 12, 'human_line_changes' => -3, 'dependencies' => ['fmt'], 'user_agent' => 'wakatime/1.139 (linux-6.8-x86_64) go1.27 vim/9.1 vim-wakatime/11.0',
    ], 'laptop');

    expect($read)->toMatchArray(['id' => '3c31d2f6-ea14-5c2d-80ec-f698ea9f6847', 'category' => 'writing_tests', 'editor' => 'Vim', 'machine' => 'laptop', 'line_number' => 12, 'human_lines_changed' => 3])->not->toHaveKey('dependencies');
});

it('keeps only the site of a page', function () {
    $read = app(WakatimeHeartbeat::class)->read(['entity' => 'https://ada:secret@github.com/ada/private?token=1', 'type' => 'url', 'time' => 1767089123]);

    expect($read)->toMatchArray(['id' => 'eb633c43-5158-5176-814c-ced48379135d', 'entity' => 'github.com', 'type' => 'domain']);
});

it('answers a list with one pair per heartbeat, in the same order', function () {
    $answer = $this->postJson("{$this->url}/heartbeats.bulk", [
        ['entity' => 'a.go', 'type' => 'file', 'time' => 1767089123], ['type' => 'file', 'time' => 1767089124], ['entity' => 'b.go', 'type' => 'file', 'time' => 1767089130.5],
    ], [...$this->key, 'X-Machine-Name' => 'caf%C3%A9'])->assertAccepted();

    expect(array_column($answer['responses'], 1))->toBe([201, 400, 201])->and($answer['responses'][2][0]['data']['entity'])->toBe('b.go')
        ->and(Heartbeat::query()->first()->machine->name)->toBe('café');
    $this->postJson("{$this->url}/heartbeats", ['type' => 'file'], $this->key)->assertUnprocessable();
    $this->postJson("{$this->url}/heartbeats.bulk", ['entity' => 'a.go'], $this->key)->assertUnprocessable();
});

it('gives the total of the day in English, at both addresses', function () {
    $this->travelTo('2026-12-09 12:00:00');
    $this->user->settings()->create(['locale' => 'fr']);
    $this->postJson("{$this->url}/heartbeats.bulk", array_map(fn (int $i) => ['entity' => 'a.go', 'type' => 'file', 'language' => 'Go', 'time' => strtotime('2026-12-09 08:00 UTC') + $i * 840], range(0, 5)), $this->key);

    foreach (['statusbar', 'status_bar'] as $path) {
        $this->getJson("{$this->url}/{$path}/today", [...$this->key, 'Accept-Language' => 'fr'])->assertOk()
            ->assertJsonPath('data.grand_total', ['total_seconds' => 4200, 'text' => '1 hr 10 mins', 'digital' => '1:10', 'decimal' => '1.16', 'hours' => 1, 'minutes' => 10])
            ->assertJsonPath('data.languages.0.name', 'Go');
    }
});

it('refuses an unknown key, or one without the permission', function () {
    $this->getJson("{$this->url}/statusbar/today", ['Authorization' => 'Basic '.base64_encode('nothing')])->assertUnauthorized();
    $this->getJson("{$this->url}/statusbar/today")->assertUnauthorized();
    $this->getJson("{$this->url}/projects", $this->key)->assertForbidden();
});
