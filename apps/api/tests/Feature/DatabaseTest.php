<?php

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function addProject(User $user, string $name = 'shop'): string
{
    $id = (string) Str::uuid7();
    DB::table('projects')->insert(['id' => $id, 'user_id' => $user->id, 'name' => $name, 'first_seen_at' => now(), 'last_seen_at' => now()]);
    DB::table('project_aliases')->insert(['user_id' => $user->id, 'name' => $name, 'project_id' => $id]);

    return $id;
}

function addMachine(User $user): string
{
    $id = (string) Str::uuid7();
    DB::table('machines')->insert(['id' => $id, 'user_id' => $user->id, 'reported_name' => 'laptop', 'name' => 'laptop', 'last_seen_at' => now()]);

    return $id;
}

/** @param array<string, mixed> $values */
function addHeartbeat(User $user, array $values = []): void
{
    DB::table('heartbeats')->insert(['user_id' => $user->id, 'client_id' => (string) Str::uuid(), 'time' => '1798650000.123456', 'entity' => 'src/app.ts', 'type' => 'file', ...$values]);
}

it('refuses a username or an address already used, whatever the capitals', function (array $values) {
    User::factory()->create(['username' => 'ada', 'email' => 'ada@example.com']);

    expect(fn () => User::factory()->create($values))->toThrow(UniqueConstraintViolationException::class);
})->with([
    'username' => [['username' => 'Ada']],
    'address' => [['email' => 'Ada@Example.com']],
]);

it('accepts an account that only signs in with GitHub', function () {
    $user = User::factory()->create(['password' => null]);

    expect($user->fresh()->password)->toBeNull()->and(Str::isUuid($user->id))->toBeTrue();
});

it('starts a new account with the defaults of the contract, and nothing masked', function () {
    $user = User::factory()->create();
    DB::table('user_settings')->insert(['user_id' => $user->id]);

    $settings = DB::table('user_settings')->first();

    expect($settings->idle_timeout_minutes)->toBe(15)
        ->and($settings->timezone)->toBe('UTC')
        ->and((bool) $settings->hide_file_names)->toBeFalse()
        ->and(json_decode($settings->exclude))->toBe([]);
});

it('refuses the same heartbeat twice for one person', function () {
    $user = User::factory()->create();
    $id = (string) Str::uuid();
    addHeartbeat($user, ['client_id' => $id]);

    expect(fn () => addHeartbeat($user, ['client_id' => $id]))->toThrow(UniqueConstraintViolationException::class);
});

it('accepts an identifier that someone else already used', function () {
    $id = (string) Str::uuid();
    addHeartbeat(User::factory()->create(), ['client_id' => $id]);
    addHeartbeat(User::factory()->create(), ['client_id' => $id]);

    expect(DB::table('heartbeats')->count())->toBe(2);
});

it('keeps the decimals of an instant', function () {
    addHeartbeat(User::factory()->create());

    expect(round((float) DB::table('heartbeats')->value('time'), 6))->toBe(1798650000.123456);
});

it('keeps the time of a machine that is forgotten', function () {
    $user = User::factory()->create();
    $machine = addMachine($user);
    addHeartbeat($user, ['machine_id' => $machine]);

    DB::table('machines')->delete($machine);

    expect(DB::table('heartbeats')->sole()->machine_id)->toBeNull();
});

it('finds a project by its old name after it is renamed', function () {
    $user = User::factory()->create();
    $project = addProject($user, 'shop');

    DB::table('projects')->where('id', $project)->update(['name' => 'Store']);

    expect(DB::table('project_aliases')->where(['user_id' => $user->id, 'name' => 'shop'])->value('project_id'))->toBe($project);
});

it('deletes everything of an account, and nothing of another', function () {
    $people = User::factory()->count(2)->create();
    foreach ($people as $user) {
        $project = addProject($user);
        $hash = fn () => hash('sha256', Str::random());
        addHeartbeat($user, ['project_id' => $project, 'machine_id' => addMachine($user)]);
        DB::table('user_settings')->insert(['user_id' => $user->id]);
        DB::table('access_tokens')->insert(['id' => Str::uuid7(), 'user_id' => $user->id, 'token_hash' => $hash(), 'expires_at' => now()]);
        DB::table('password_resets')->insert(['user_id' => $user->id, 'token_hash' => $hash(), 'expires_at' => now()]);
        DB::table('email_verifications')->insert(['user_id' => $user->id, 'email' => $user->email, 'token_hash' => $hash(), 'expires_at' => now()]);
        DB::table('api_keys')->insert(['id' => Str::uuid7(), 'user_id' => $user->id, 'name' => 'Editor', 'prefix' => 'tw_abc', 'secret_hash' => $hash(), 'scopes' => '["stats:read"]']);
        DB::table('device_authorizations')->insert(['id' => Str::uuid7(), 'user_id' => $user->id, 'device_code_hash' => $hash(), 'user_code' => Str::random(8), 'client_name' => 'VS Code', 'machine_name' => 'laptop', 'expires_at' => now()]);
        DB::table('durations')->insert(['user_id' => $user->id, 'project_id' => $project, 'start_time' => 1, 'end_time' => 2, 'category' => 'coding']);
        DB::table('daily_summaries')->insert(['user_id' => $user->id, 'project_id' => $project, 'date' => '2026-12-30', 'dimension' => 'language', 'value' => 'PHP', 'human_seconds' => 1]);
    }

    $people[0]->delete();

    $owned = collect(Schema::getTableListing(Schema::getCurrentSchemaListing(), schemaQualified: false))->filter(fn (string $table) => $table !== 'sessions' && Schema::hasColumn($table, 'user_id'));
    expect($owned)->toHaveCount(12);
    foreach ($owned as $table) {
        expect(DB::table($table)->pluck('user_id')->all())->toBe([$people[1]->id], $table);
    }
});

it('can be undone and done again', function () {
    Artisan::call('migrate:rollback');
    expect(Schema::hasTable('users'))->toBeFalse()->and(Schema::hasTable('heartbeats'))->toBeFalse();

    Artisan::call('migrate');
    expect(Schema::hasTable('heartbeats'))->toBeTrue();
});
