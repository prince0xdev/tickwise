<?php

use App\Models\BackgroundJob;
use App\Models\Goal;
use App\Models\Machine;
use App\Models\Project;
use App\Models\User;

beforeEach(function () {
    $this->travelTo('2026-12-01 20:00:00');
    $this->user = User::factory()->create();
    $this->session = sessionOf($this->user);
    $this->send = fn (array $beats) => $this->postJson('/api/v1/heartbeats/batch', ['heartbeats' => $beats], $this->session)->assertAccepted();
    ($this->send)([
        beat('2026-12-01 10:00', ['branch' => 'main', 'language' => 'TypeScript', 'machine' => 'laptop', 'editor' => 'Vim']),
        beat('2026-12-01 10:10', ['branch' => 'cart', 'entity' => 'cart.py', 'language' => 'Python', 'machine' => 'laptop', 'editor' => 'VS Code']),
        beat('2026-12-01 12:00', ['project' => 'blog']), beat('2026-12-01 12:05', ['project' => 'blog']),
    ]);
    $this->shop = Project::query()->where('name', 'shop')->sole();
    $this->blog = Project::query()->where('name', 'blog')->sole();
});

it('lists the projects with their time, the busiest first', function () {
    $this->shop->update(['archived' => true]);
    $names = fn (string $query = '') => array_column($this->getJson("/api/v1/projects{$query}", $this->session)->assertOk()['data'], 'name');

    expect($names())->toBe(['shop', 'blog'])->and($names('?archived=false'))->toBe(['blog'])->and($names('?archived=true'))->toBe(['shop'])->and($names('?search=BLO'))->toBe(['blog']);
    $this->getJson("/api/v1/projects/{$this->shop->id}", $this->session)->assertJson(['totals' => ['human_seconds' => 600], 'first_seen_at' => '2026-12-01T10:00:00Z', 'last_seen_at' => '2026-12-01T10:10:00Z', 'repository' => null]);
});

it('shows every branch and every file, even without time yet', function () {
    $this->getJson("/api/v1/projects/{$this->shop->id}/branches?from=2026-12-01&to=2026-12-01", $this->session)->assertOk()->assertExactJson(['data' => [
        ['name' => 'main', 'human_seconds' => 600, 'agent_seconds' => 0, 'last_seen_at' => '2026-12-01T10:00:00Z'],
        ['name' => 'cart', 'human_seconds' => 0, 'agent_seconds' => 0, 'last_seen_at' => '2026-12-01T10:10:00Z'],
    ], 'next_cursor' => null]);
    $page = $this->getJson("/api/v1/projects/{$this->shop->id}/files?from=2026-12-01&to=2026-12-01&limit=1", $this->session)->assertJsonPath('data.0.path', 'src/app.ts');
    $this->getJson("/api/v1/projects/{$this->shop->id}/files?from=2026-12-01&to=2026-12-01&limit=1&cursor={$page['next_cursor']}", $this->session)
        ->assertExactJson(['data' => [['path' => 'cart.py', 'language' => 'Python', 'human_seconds' => 0, 'agent_seconds' => 0]], 'next_cursor' => null]);
});

it('keeps receiving time after a new name', function () {
    $this->patchJson("/api/v1/projects/{$this->shop->id}", ['name' => 'store', 'hourly_rate' => 45.5, 'color' => '#ff8800'], $this->session)->assertOk()->assertJson(['name' => 'store', 'hourly_rate' => 45.5]);
    ($this->send)([beat('2026-12-01 10:12'), beat('2026-12-01 10:14', ['project' => 'store'])]);

    expect(Project::query()->count())->toBe(2)->and($this->shop->heartbeats()->count())->toBe(4);
    $this->patchJson("/api/v1/projects/{$this->shop->id}", ['name' => 'blog'], $this->session)->assertUnprocessable();
});

it('merges two projects without losing time, and sends the old name to the right one', function () {
    [$both, $source] = Goal::factory()->count(2)->for($this->user)->create();
    $both->projects()->attach([$this->shop->id, $this->blog->id]);
    $source->projects()->attach($this->blog);

    $this->postJson("/api/v1/projects/{$this->shop->id}/merge", ['source_project_id' => $this->blog->id], $this->session)->assertAccepted()->assertJson(['kind' => 'recompute']);
    ($this->send)([beat('2026-12-01 12:08', ['project' => 'blog'])]);

    expect(BackgroundJob::query()->sole()->status->value)->toBe('succeeded')->and(Project::query()->sole()->id)->toBe($this->shop->id);
    $this->getJson("/api/v1/projects/{$this->shop->id}", $this->session)->assertJson(['totals' => ['human_seconds' => 1080], 'last_seen_at' => '2026-12-01T12:08:00Z']);
    foreach ([$both, $source] as $goal) {
        expect($goal->projects()->pluck('projects.id')->all())->toBe([$this->shop->id]);
    }
});

it('refuses to merge a project with itself or with the one of someone else', function () {
    foreach ([$this->shop->id, Project::factory()->create()->id] as $id) {
        $this->postJson("/api/v1/projects/{$this->shop->id}/merge", ['source_project_id' => $id], $this->session)->assertUnprocessable();
    }
});

it('hides a project and a machine from everyone else', function () {
    $other = sessionOf(User::factory()->create());
    $machine = Machine::query()->sole()->id;

    foreach (["projects/{$this->shop->id}", "projects/{$this->shop->id}/files?from=2026-12-01&to=2026-12-01", "projects/{$this->shop->id}/branches?from=2026-12-01&to=2026-12-01"] as $path) {
        $this->getJson("/api/v1/{$path}", $other)->assertNotFound();
    }
    $this->patchJson("/api/v1/projects/{$this->shop->id}", ['name' => 'mine'], $other)->assertNotFound();
    $this->postJson("/api/v1/projects/{$this->shop->id}/merge", ['source_project_id' => $this->blog->id], $other)->assertNotFound();
    $this->patchJson("/api/v1/machines/{$machine}", ['name' => 'mine'], $other)->assertNotFound();
    $this->deleteJson("/api/v1/machines/{$machine}", [], $other)->assertNotFound();
});

it('renames a machine, then forgets it without losing time', function () {
    $machine = $this->getJson('/api/v1/machines', $this->session)->assertOk()->assertJsonPath('data.0.editor', 'VS Code')['data'][0]['id'];
    $labels = fn () => array_column($this->getJson('/api/v1/stats/breakdown?from=2026-12-01&to=2026-12-01&by=machine', $this->session)['items'], 'human_seconds', 'label');

    $this->patchJson("/api/v1/machines/{$machine}", ['name' => 'Studio'], $this->session)->assertOk()->assertJson(['name' => 'Studio']);
    ($this->send)([beat('2026-12-01 10:15', ['machine' => 'laptop'])]);
    expect($labels())->toBe(['Studio' => 900, 'Unknown' => 300])->and(Machine::query()->count())->toBe(1);

    $this->deleteJson("/api/v1/machines/{$machine}", [], $this->session)->assertNoContent();
    expect($labels())->toBe(['Unknown' => 1200])->and(Machine::query()->count())->toBe(0);
});
