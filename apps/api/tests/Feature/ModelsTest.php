<?php

use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;
use App\Models\Webhook;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

/** @return list<class-string<Model>> */
function modelsWithFactory(): array
{
    return array_values(array_filter(
        array_map(fn (string $file) => 'App\\Models\\'.basename($file, '.php'), glob(__DIR__.'/../../app/Models/*.php')),
        fn (string $model) => method_exists($model, 'factory'),
    ));
}

it('saves and reads back each model, with its casts and relations', function (string $model) {
    $saved = $model::factory()->create();
    $read = $model::query()->sole();

    expect($read->attributesToArray())->toBeArray();
    foreach ((new ReflectionClass($model))->getMethods(ReflectionMethod::IS_PUBLIC) as $method) {
        if ($method->class === $model && is_a((string) $method->getReturnType(), Relation::class, true)) {
            expect($read->{$method->name}()->get())->toBeIterable();
        }
    }
    expect($saved->exists)->toBeTrue();
})->with(fn () => array_filter(modelsWithFactory(), fn (string $model) => $model !== User::class));

it('gives the same value to a new model as the database', function (string $model) {
    $defaults = collect(Schema::getColumns((new $model)->getTable()))->pluck('name');
    $made = $model::factory()->create();

    foreach (array_keys((new $model)->getAttributes()) as $attribute) {
        expect($defaults)->toContain($attribute);
        $values = $made->getAttributes();
        unset($values[$attribute]);
        if (! $made->getIncrementing() && ! in_array('id', $defaults->all(), true)) {
            DB::table($made->getTable())->delete();
        } elseif (isset($values['id'])) {
            DB::table($made->getTable())->where('id', $values['id'])->delete();
        }
        DB::table($made->getTable())->insert($values);

        expect($model::query()->sole()->{$attribute})->toEqual((new $model)->{$attribute}, "{$model}::{$attribute}");
    }
})->with(fn () => array_filter(modelsWithFactory(), fn (string $model) => (new $model)->getAttributes() !== []));

it('lets every column be filled, except those the database gives', function (string $model) {
    $columns = array_diff(Schema::getColumnListing((new $model)->getTable()), ['id', 'created_at', 'updated_at']);

    expect((new $model)->getFillable())->toEqualCanonicalizing(array_values($columns));
})->with(fn () => array_filter(modelsWithFactory(), fn (string $model) => $model !== User::class));

it('never shows a secret, a hash or a place on the disk', function (string $model) {
    $secret = '/(_hash|secret|api_key|access_token|refresh_token|password|^path)$/';
    $shown = array_keys($model::factory()->create()->toArray());

    expect(preg_grep($secret, $shown))->toBe([])
        ->and(array_diff(preg_grep($secret, Schema::getColumnListing((new $model)->getTable())), (new $model)->getHidden()))->toBe([]);
})->with(fn () => modelsWithFactory());

it('encrypts the secrets it must read again', function () {
    $webhook = Webhook::factory()->create(['signing_secret' => 'readable']);

    expect(DB::table('webhooks')->value('signing_secret'))->not->toContain('readable')
        ->and($webhook->fresh()->signing_secret)->toBe('readable');
});

it('gives a member its role in a team', function () {
    $team = Team::factory()->create();
    $team->members()->attach(User::factory()->create(), ['role' => TeamRole::Viewer]);

    expect($team->members()->sole()->pivot->role)->toBe(TeamRole::Viewer);
});

it('deletes everything of an account, and nothing of another', function () {
    [$leaving, $staying] = User::factory()->count(2)->create();
    $owned = [];
    foreach (modelsWithFactory() as $model) {
        $key = array_values(array_intersect(['user_id', 'owner_id'], (new $model)->getFillable()))[0] ?? null;
        if ($key === null) {
            continue;
        }
        $owned[(new $model)->getTable()] = $key;
        foreach ([$leaving, $staying] as $user) {
            $model::factory()->create([$key => $user->id]);
        }
    }

    $leaving->delete();

    expect(count($owned))->toBeGreaterThan(30);
    foreach ($owned as $table => $key) {
        expect(DB::table($table)->where($key, $leaving->id)->count())->toBe(0, $table)
            ->and(DB::table($table)->where($key, $staying->id)->count())->toBeGreaterThan(0, $table);
    }
});
