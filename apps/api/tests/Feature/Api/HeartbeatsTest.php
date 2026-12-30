<?php

use App\Enums\ApiScope;
use App\Models\Heartbeat;
use App\Models\Machine;
use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->session = sessionOf($this->user);
    $this->send = fn (array $beats, ?array $as = null) => $this->postJson('/api/v1/heartbeats/batch', ['heartbeats' => $beats], $as ?? $this->session);
});

it('counts a heartbeat sent twice only once, even in the same batch', function () {
    $beat = beat('2026-12-01 10:00');
    ($this->send)([$beat, [...$beat, 'id' => strtoupper($beat['id'])]])->assertAccepted()->assertJson(['accepted' => 1, 'duplicates' => 1, 'rejected' => 0]);
    ($this->send)([$beat])->assertJson(['accepted' => 0, 'duplicates' => 1]);
    $this->postJson('/api/v1/heartbeats', $beat, $this->session)->assertAccepted()->assertExactJson(['id' => $beat['id'], 'status' => 'duplicate']);
    expect(Heartbeat::query()->count())->toBe(1);

    // The same identifier from someone else is another heartbeat.
    ($this->send)([$beat], sessionOf(User::factory()->create()))->assertJson(['accepted' => 1]);
});

it('refuses a wrong heartbeat alone, and never keeps a field that could hold code', function (array $wrong) {
    $good = beat('2026-12-01 10:00');
    $answer = ($this->send)([[...beat('2026-12-01 10:01'), ...$wrong], $good])->assertAccepted()->assertJson(['accepted' => 1, 'rejected' => 1]);

    expect($answer['results'][0]['status'])->toBe('rejected')->and($answer['results'][0]['error'])->toBeString()->and($answer['results'][1]['status'])->toBe('accepted');
    $this->postJson('/api/v1/heartbeats', [...beat('2026-12-01 10:01'), ...$wrong], $this->session)->assertUnprocessable();
    expect(Heartbeat::query()->sole()->client_id)->toBe($good['id']);
})->with([
    'code' => [['content' => 'const secret = 1']], 'prompt' => [['prompt' => 'Write a test']], 'no UUID' => [['id' => '12']], 'no file' => [['entity' => '']],
    'long file' => [['entity' => str_repeat('a', 2049)]], 'type' => [['type' => 'mood']], 'category' => [['category' => 'mood']], 'text time' => [['time' => '1767089123']], 'huge time' => [['time' => 1e12]],
]);

it('refuses an empty batch, and more than 100 heartbeats', function () {
    ($this->send)([])->assertUnprocessable();
    ($this->send)(array_map(fn () => beat('2026-12-01 10:00'), range(1, 101)))->assertUnprocessable();
    ($this->send)(array_map(fn (int $second) => beat("2026-12-01 10:00:{$second}"), range(10, 59)))->assertAccepted()->assertJson(['accepted' => 50]);
});

it('keeps the time even when a detail is strange', function () {
    ($this->send)([beat('2026-12-01 10:00', ['branch' => str_repeat('é', 300)."\0", 'lines' => -1, 'cursor_position' => 99999999999, 'machine' => '123', 'project' => '456'])])->assertJson(['accepted' => 1]);

    expect(Heartbeat::query()->sole())->branch->toBe(str_repeat('é', 255))->lines->toBeNull()->cursor_position->toBeNull()
        ->and(Project::query()->sole()->name)->toBe('456')->and(Machine::query()->sole()->name)->toBe('123');
});

it('gives back the heartbeats page by page, in order', function () {
    $beats = array_map(fn (int $minute) => beat("2026-12-01 10:0{$minute}", ['time' => strtotime("2026-12-01 10:0{$minute} UTC") + 0.25, 'machine' => 'laptop']), range(0, 4));
    ($this->send)(array_reverse($beats));

    [$ids, $cursor] = [[], null];
    do {
        $page = $this->getJson('/api/v1/heartbeats?from=2026-12-01&to=2026-12-01&limit=2'.($cursor ? '&cursor='.urlencode($cursor) : ''), $this->session)->assertOk();
        array_push($ids, ...array_column($page['data'], 'id'));
    } while ($cursor = $page['next_cursor']);

    expect($ids)->toBe(array_column($beats, 'id'))->and($page['data'][0])->toMatchArray(['time' => $beats[4]['time'], 'project' => 'shop', 'machine' => 'laptop', 'category' => 'coding', 'is_write' => false]);
    $this->getJson('/api/v1/heartbeats?from=2026-12-01&to=2026-12-01&cursor='.base64_encode('1 or 1|x'), $this->session)->assertUnprocessable();
});

it('deletes the days asked, with their time, for the project asked', function () {
    ($this->send)([beat('2026-12-01 10:00'), beat('2026-12-01 10:10'), beat('2026-12-02 10:00'), beat('2026-12-02 10:10'), beat('2026-12-02 12:00', ['project' => 'blog']), beat('2026-12-02 12:05', ['project' => 'blog'])]);
    $shop = Project::query()->where('name', 'shop')->sole()->id;
    $time = fn () => $this->getJson('/api/v1/stats/summary?from=2026-12-01&to=2026-12-02', $this->session)['totals']['human_seconds'];
    expect($time())->toBe(1500);

    $this->deleteJson('/api/v1/heartbeats?from=2026-12-02&to=2026-12-02', [], keyOf($this->user, ...ApiScope::cases()))->assertForbidden();
    $this->deleteJson("/api/v1/heartbeats?from=2026-12-02&to=2026-12-02&project_id={$shop}", [], $this->session)->assertOk()->assertExactJson(['deleted' => 2]);
    expect($time())->toBe(900);
});

it('makes the names of a batch before its transaction, always in the same order', function () {
    $user = User::factory()->create();
    $made = [];
    $outside = DB::transactionLevel();
    DB::listen(function ($query) use (&$made, $outside) {
        if (preg_match('/^insert .*into .(projects|machines)/', $query->sql)) {
            $made[] = [collect($query->bindings)->first(fn ($value) => in_array($value, ['alpha', 'beta', 'desk', 'laptop'], true)), DB::transactionLevel() - $outside];
        }
    });

    $this->postJson('/api/v1/heartbeats/batch', ['heartbeats' => [beat('2026-12-02 10:00', ['project' => 'beta', 'machine' => 'laptop']), beat('2026-12-02 10:01', ['project' => 'alpha', 'machine' => 'desk'])]], sessionOf($user))->assertStatus(202);

    expect($made)->toBe([['alpha', 0], ['beta', 0], ['desk', 0], ['laptop', 0]]);
});

it('lets the calculation refer to the projects a batch holds, on PostgreSQL', function () {
    $locks = [];
    DB::listen(function ($query) use (&$locks) {
        if (preg_match('/from "projects".* (for .*)$/', $query->sql, $found)) {
            $locks[] = $found[1];
        }
    });

    $this->postJson('/api/v1/heartbeats/batch', ['heartbeats' => [beat('2026-12-02 10:00')]], sessionOf(User::factory()->create()))->assertStatus(202);

    expect($locks)->toBe(['for no key update']);
})->skip(fn () => DB::connection()->getDriverName() !== 'pgsql', 'Only PostgreSQL has this lock.');
