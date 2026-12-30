<?php

use App\Models\Project;
use App\Models\User;
use App\Services\TimeCalculator;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->session = sessionOf($this->user);
    $this->send = fn (array $beats) => $this->postJson('/api/v1/heartbeats/batch', ['heartbeats' => $beats], $this->session)->assertAccepted();
    $this->read = fn (string $path, string $from, ?string $to = null, string $more = '') => $this->getJson("/api/v1/stats/{$path}?from={$from}&to=".($to ?? $from).$more, $this->session)->assertOk()->json();
    $this->seconds = fn (string $from, ?string $to = null) => ($this->read)('summary', $from, $to)['totals']['human_seconds'];
    $this->set = fn (array $settings) => $this->patchJson('/api/v1/me/settings', $settings, $this->session)->assertOk();
});

it('counts 2 minutes of code, 13 of pause and 1 of code as the specification says', function () {
    ($this->send)(array_map(fn (string $time) => beat("2026-12-01 {$time}"), ['10:00', '10:02', '10:15', '10:16']));

    expect(($this->seconds)('2026-12-01'))->toBe(960);
    ($this->set)(['idle_timeout_minutes' => 10]);
    expect(($this->seconds)('2026-12-01'))->toBe(180);
});

it('counts a gap as long as the delay, and not one second more', function () {
    ($this->send)([beat('2026-12-01 10:00:00'), beat('2026-12-01 10:15:00'), beat('2026-12-01 10:30:01')]);

    expect(($this->seconds)('2026-12-01'))->toBe(900);
});

it('gives the same time whatever the order of arrival', function () {
    $beats = array_map(fn (int $i) => beat('2026-12-01 23:30', ['time' => strtotime('2026-12-01 23:30 UTC') + $i * 400 + 0.5, 'project' => ['shop', 'blog'][$i % 2]]), range(0, 11));
    ($this->send)([$beats[11], $beats[0], $beats[5]]);
    ($this->send)([$beats[3], $beats[10], $beats[7], $beats[1]]);
    ($this->send)([$beats[2], $beats[4], $beats[6], $beats[8], $beats[9]]);
    $rows = fn () => [
        DB::table('durations')->orderBy('start_time')->get(['project_id', 'start_time', 'end_time', 'category'])->toJson(),
        DB::table('daily_summaries')->orderBy('date')->orderBy('dimension')->orderBy('project_id')->orderBy('value')->get(['project_id', 'date', 'dimension', 'value', 'human_seconds'])->toJson(),
    ];
    $step = $rows();
    app(TimeCalculator::class)->recalculate($this->user->fresh());

    expect($rows())->toBe($step)->and(($this->seconds)('2026-12-01', '2026-12-02'))->toBe(4400)
        // Midnight cuts the gap between the two days: 1799.5 seconds, then 2600.5.
        ->and(($this->seconds)('2026-12-01'))->toBe(1800)->and(($this->seconds)('2026-12-02'))->toBe(2601);
});

it('starts the day at midnight where the person is', function () {
    ($this->send)([beat('2026-12-01 22:30'), beat('2026-12-01 22:40')]);
    expect(($this->seconds)('2026-12-01'))->toBe(600);

    ($this->set)(['timezone' => 'Asia/Tokyo']);
    expect(($this->seconds)('2026-12-01'))->toBe(0)->and(($this->seconds)('2026-12-02'))->toBe(600)
        ->and(($this->read)('timeline', '2026-12-02', null, '&interval=day')['points'][0])->toMatchArray(['start' => '2026-12-01T15:00:00Z', 'end' => '2026-12-02T15:00:00Z', 'human_seconds' => 600]);
});

it('follows the day the clocks change', function () {
    ($this->set)(['timezone' => 'Europe/Paris']);
    ($this->send)([beat('2026-03-29 00:55'), beat('2026-03-29 01:05')]);

    $hours = ($this->read)('timeline', '2026-03-29', null, '&interval=hour')['points'];
    expect($hours)->toHaveCount(23)->and(array_sum(array_column($hours, 'human_seconds')))->toBe(600);
});

it('gives each gap to the first heartbeat, and adds up the same everywhere', function () {
    ($this->send)([
        beat('2026-12-01 10:00', ['language' => 'PHP', 'editor' => 'VS Code', 'machine' => 'laptop', 'branch' => 'main']),
        beat('2026-12-01 10:10', ['project' => 'blog', 'category' => 'debugging', 'entity' => 'post.md']),
        beat('2026-12-01 10:12', ['project' => null]),
        beat('2026-12-01 10:13'),
    ]);

    expect(array_column(($this->read)('breakdown', '2026-12-01', null, '&by=project')['items'], 'human_seconds', 'label'))->toBe(['shop' => 600, 'blog' => 120, 'Unknown' => 60])
        ->and(array_column(($this->read)('breakdown', '2026-12-01', null, '&by=language')['items'], 'human_seconds', 'label'))->toBe(['PHP' => 600, 'Unknown' => 180])
        ->and(($this->read)('breakdown', '2026-12-01', null, '&by=machine&limit=1')['items'])->toHaveCount(1);
    foreach (['project', 'language', 'editor', 'machine', 'branch', 'file', 'category'] as $by) {
        $items = ($this->read)('breakdown', '2026-12-01', null, "&by={$by}")['items'];
        expect(array_sum(array_column($items, 'human_seconds')))->toBe(780, $by)->and(round(array_sum(array_column($items, 'share')), 4))->toBe(1.0);
    }
    foreach (['15m', 'hour', 'day', 'week', 'month'] as $interval) {
        expect(array_sum(array_column(($this->read)('timeline', '2026-12-01', null, "&interval={$interval}")['points'], 'human_seconds')))->toBe(780, $interval);
    }
    expect(($this->read)('durations', '2026-12-01')['data'])->toHaveCount(3)->and(array_sum(array_column(($this->read)('durations', '2026-12-01')['data'], 'seconds')))->toBe(780);
});

it('does not show a website as an unknown language', function () {
    ($this->send)([beat('2026-12-01 10:00', ['type' => 'domain', 'entity' => 'github.com', 'category' => 'browsing']), beat('2026-12-01 10:05', ['type' => 'domain', 'entity' => 'github.com'])]);

    expect(($this->read)('breakdown', '2026-12-01', null, '&by=language')['items'])->toBe([])->and(($this->seconds)('2026-12-01'))->toBe(300);
});

it('compares with the period before, and finds the best day', function () {
    ($this->send)([beat('2026-12-02 10:00'), beat('2026-12-02 10:05'), beat('2026-12-03 10:00'), beat('2026-12-03 10:10'), beat('2026-12-01 10:00'), beat('2026-12-01 10:01')]);

    expect(($this->read)('summary', '2026-12-02', '2026-12-03', '&compare=true'))
        ->toMatchArray(['active_days' => 2, 'daily_average_seconds' => 450, 'best_day' => '2026-12-03'])->previous->human_seconds->toBe(60)
        ->and(($this->read)('summary', '2026-12-02', '2026-12-03')['previous'])->toBeNull()
        ->and(($this->read)('summary', '2026-11-01', '2026-11-02'))->toMatchArray(['active_days' => 0, 'daily_average_seconds' => 0, 'best_day' => null]);
});

it('groups the weeks as the person starts them', function (string $start, array $expected) {
    ($this->set)(['week_start' => $start]);
    // 5 December 2026 is a Saturday.
    $points = ($this->read)('timeline', '2026-12-05', '2026-12-08', '&interval=week')['points'];

    expect(array_map(fn (array $point) => substr($point['start'], 0, 10), $points))->toBe($expected);
})->with([['monday', ['2026-12-05', '2026-12-07']], ['sunday', ['2026-12-05', '2026-12-06']]]);

it('tells the day so far', function () {
    $this->travelTo('2026-12-09 12:00:00');
    ($this->send)([beat('2026-12-09 07:00', ['branch' => 'main']), beat('2026-12-09 07:10', ['branch' => 'cart']), beat('2026-12-08 10:00'), beat('2026-12-08 10:07')]);

    $today = $this->getJson('/api/v1/stats/today', $this->session)->assertOk()->json();
    expect($today)->toMatchArray(['date' => '2026-12-09', 'average_human_seconds' => 60, 'goals' => [], 'active_ai_sessions' => 0])
        ->and($today['totals'])->toBe(['human_seconds' => 600, 'agent_seconds' => 0, 'agent_wall_seconds' => 0, 'ai_cost_usd' => 0])
        ->and($today['current_project'])->toMatchArray(['name' => 'shop', 'branch' => 'cart', 'today_seconds' => 600, 'week_seconds' => 1020])
        // The day goes from 8:00 to 20:00, and widens for the work done at 7:00.
        ->and($today['hours'])->toHaveCount(52)->and($today['hours'][0])->toMatchArray(['start' => '2026-12-09T07:00:00Z', 'human_seconds' => 600]);
});

it('refuses dates that make no sense', function (string $query) {
    $this->getJson("/api/v1/stats/{$query}", $this->session)->assertUnprocessable();
})->with(['summary', 'summary?from=yesterday&to=yesterday', 'summary?from=2026-12-02&to=2026-12-01', 'summary?from=0000-01-01&to=2026-12-01', 'breakdown?from=2026-12-01&to=2026-12-01&by=mood', 'timeline?from=2026-01-01&to=2026-12-01&interval=15m']);

it('never mixes the time of two people', function () {
    ($this->send)([beat('2026-12-01 10:00'), beat('2026-12-01 10:05')]);
    $project = Project::query()->sole()->id;
    $other = sessionOf(User::factory()->create());

    foreach (['', "&project_id={$project}"] as $more) {
        expect($this->getJson("/api/v1/stats/summary?from=2026-12-01&to=2026-12-01{$more}", $other)['totals']['human_seconds'])->toBe(0);
        $this->getJson("/api/v1/stats/durations?from=2026-12-01&to=2026-12-01{$more}", $other)->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/heartbeats?from=2026-12-01&to=2026-12-01{$more}", $other)->assertJsonCount(0, 'data');
    }
});
