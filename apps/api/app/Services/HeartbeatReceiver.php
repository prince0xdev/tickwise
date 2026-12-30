<?php

namespace App\Services;

use App\Enums\Category;
use App\Enums\HeartbeatType;
use App\Jobs\RecalculateTime;
use App\Models\Machine;
use App\Models\Project;
use App\Models\ProjectAlias;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Keeps heartbeats. One that is wrong is refused alone, and one sent twice counts once.
 */
class HeartbeatReceiver
{
    /** Counts, which are worth less than the time: a strange one is forgotten, not the heartbeat. */
    private const COUNTS = ['lines', 'line_number', 'cursor_position', 'human_lines_changed', 'ai_lines_changed', 'unknown_lines_changed'];

    /** Names, cut at the size of their column. */
    private const NAMES = ['project', 'branch', 'language', 'editor', 'machine'];

    private const FIELDS = ['id', 'entity', 'type', 'time', 'category', 'is_write', 'ai_session_id', ...self::NAMES, ...self::COUNTS];

    /** Two heartbeats further apart than a day are recalculated separately. */
    private const SAME_SPAN = 86400;

    /**
     * @param  array<int, mixed>  $items
     * @return list<array{id: string, status: string, error?: string}>
     */
    public function receive(User $user, array $items): array
    {
        $results = [];
        $beats = [];
        foreach (array_values($items) as $index => $item) {
            $id = is_array($item) && is_string($item['id'] ?? null) ? $item['id'] : '';
            $error = $this->errorOf($item);
            if ($error !== null) {
                $results[$index] = ['id' => $id, 'status' => 'rejected', 'error' => $error];

                continue;
            }
            $key = Str::lower($id);
            $results[$index] = ['id' => $id, 'status' => isset($beats[$key]) ? 'duplicate' : 'accepted'];
            $beats[$key] ??= $this->clean($item);
        }

        if ($beats !== []) {
            $new = DB::transaction(fn () => $this->save($user, $beats), 3);
            foreach ($results as $index => $result) {
                if ($result['status'] === 'accepted' && ! isset($new[Str::lower($result['id'])])) {
                    $results[$index]['status'] = 'duplicate';
                }
            }
            if ($new !== []) {
                RecalculateTime::dispatch($user, $this->spans(array_column($new, 'time')));
            }
        }

        return $results;
    }

    private function errorOf(mixed $item): ?string
    {
        if (! is_array($item)) {
            return __('A heartbeat must be an object.');
        }
        // An unknown field could hold code, a prompt or an answer.
        $unknown = array_diff(array_keys($item), self::FIELDS);
        if ($unknown !== []) {
            return __('Unknown field: :field.', ['field' => Str::limit((string) reset($unknown), 50)]);
        }
        $validator = Validator::make($item, [
            'id' => ['required', 'uuid'],
            'entity' => ['required', 'string', 'max:2048'],
            'type' => ['required', Rule::enum(HeartbeatType::class)],
            'time' => ['required', 'numeric:strict', 'min:0', 'max:9999999999'],
            'category' => ['nullable', Rule::enum(Category::class)],
            'is_write' => ['nullable', 'boolean:strict'],
            'ai_session_id' => ['nullable', 'uuid'],
            ...array_fill_keys(self::NAMES, ['nullable', 'string']),
            ...array_fill_keys(self::COUNTS, ['nullable', 'integer:strict']),
        ])->stopOnFirstFailure();

        return $validator->fails() ? $validator->errors()->first() : null;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function clean(array $item): array
    {
        $beat = [
            'client_id' => Str::lower($item['id']),
            'entity' => $item['entity'],
            'type' => $item['type'],
            'time' => number_format((float) $item['time'], 6, '.', ''),
            'category' => $item['category'] ?? Category::Coding->value,
            'is_write' => $item['is_write'] ?? false,
            'ai_session_id' => $item['ai_session_id'] ?? null,
        ];
        foreach (self::NAMES as $field) {
            $value = $item[$field] ?? null;
            $beat[$field] = $value === null || $value === '' ? null : mb_substr($value, 0, 255);
        }
        foreach (self::COUNTS as $field) {
            $value = $item[$field] ?? null;
            $beat[$field] = $value !== null && $value >= 0 && $value <= 4294967295 ? $value : null;
        }

        return $beat;
    }

    /**
     * @param  array<string, array<string, mixed>>  $beats  By identifier
     * @return array<string, array<string, mixed>> Those that were not known
     */
    private function save(User $user, array $beats): array
    {
        $known = DB::table('heartbeats')->where('user_id', $user->id)->whereIn('client_id', array_map(strval(...), array_keys($beats)))->pluck('client_id');
        $new = array_diff_key($beats, $known->flip()->all());
        if ($new === []) {
            return [];
        }
        $projects = $this->projects($user, $new);
        $machines = $this->machines($user, $new);
        $now = now();
        $rows = array_map(function (array $beat) use ($user, $projects, $machines, $now): array {
            $row = [
                ...$beat,
                'user_id' => $user->id,
                'project_id' => $beat['project'] === null ? null : $projects[$beat['project']],
                'machine_id' => $beat['machine'] === null ? null : $machines[$beat['machine']],
                'created_at' => $now,
            ];
            unset($row['project'], $row['machine']);

            return $row;
        }, $new);
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('heartbeats')->insertOrIgnore($chunk);
        }

        return $new;
    }

    /**
     * The project of each name, made if it's the first time.
     *
     * @param  array<string, array<string, mixed>>  $beats
     * @return array<string, string> Identifiers by name
     */
    private function projects(User $user, array $beats): array
    {
        $times = $this->timesBy('project', $beats);
        $found = [];
        foreach (array_keys($times) as $name) {
            $name = (string) $name;
            $found[$name] = $this->projectNamed($user, $name, $times[$name]);
        }
        // Locked in the same order everywhere. A merge that ran meanwhile has moved the name.
        $locked = Project::query()->whereKey(array_unique(array_values($found)))->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        foreach ($found as $name => $id) {
            $name = (string) $name;
            if (! $locked->has($id)) {
                $found[$name] = $this->projectNamed($user, $name, $times[$name]);
                $locked[$found[$name]] = Project::query()->lockForUpdate()->findOrFail($found[$name]);
            }
            $project = $locked[$found[$name]];
            $project->first_seen_at = $project->first_seen_at->min($times[$name][0]);
            $project->last_seen_at = $project->last_seen_at->max($times[$name][1]);
        }
        $locked->each->save();

        return $found;
    }

    /**
     * @param  array{Carbon, Carbon}  $times
     */
    private function projectNamed(User $user, string $name, array $times): string
    {
        $alias = ProjectAlias::query()->where('user_id', $user->id)->where('name', $name)->first();
        if ($alias !== null) {
            return $alias->project_id;
        }
        Project::query()->insertOrIgnore([
            'id' => (string) Str::uuid7(), 'user_id' => $user->id, 'name' => $name,
            'first_seen_at' => $times[0], 'last_seen_at' => $times[1], 'created_at' => now(), 'updated_at' => now(),
        ]);
        $id = $user->projects()->where('name', $name)->sole()->id;
        ProjectAlias::query()->insertOrIgnore(['user_id' => $user->id, 'name' => $name, 'project_id' => $id, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    /**
     * @param  array<string, array<string, mixed>>  $beats
     * @return array<string, string> Identifiers by name
     */
    private function machines(User $user, array $beats): array
    {
        $found = [];
        $times = $this->timesBy('machine', $beats);
        ksort($times);
        foreach ($times as $name => [, $last]) {
            $name = (string) $name;
            Machine::query()->insertOrIgnore([
                'id' => (string) Str::uuid7(), 'user_id' => $user->id, 'reported_name' => $name, 'name' => $name,
                'last_seen_at' => $last, 'created_at' => now(), 'updated_at' => now(),
            ]);
            $machine = $user->machines()->where('reported_name', $name)->sole();
            $latest = collect($beats)->filter(fn (array $beat) => $beat['machine'] === $name && $beat['editor'] !== null)->sortBy(fn (array $beat) => (float) $beat['time'])->last();
            if ($last->gte($machine->last_seen_at)) {
                $machine->fill(['last_seen_at' => $last, 'editor' => $latest['editor'] ?? $machine->editor])->save();
            }
            $found[$name] = $machine->id;
        }

        return $found;
    }

    /**
     * When each name was first and last seen.
     *
     * @param  array<string, array<string, mixed>>  $beats
     * @return array<string, array{Carbon, Carbon}>
     */
    private function timesBy(string $field, array $beats): array
    {
        $times = [];
        foreach ($beats as $beat) {
            if ($beat[$field] !== null) {
                $times[$beat[$field]][] = (int) $beat['time'];
            }
        }

        return array_map(fn (array $list) => [Carbon::createFromTimestamp(min($list)), Carbon::createFromTimestamp(max($list))], $times);
    }

    /**
     * @param  list<string>  $times
     * @return list<array{float, float}>
     */
    private function spans(array $times): array
    {
        $times = array_map(floatval(...), $times);
        sort($times);
        $spans = [];
        foreach ($times as $time) {
            $last = array_key_last($spans);
            if ($last !== null && $time - $spans[$last][1] <= self::SAME_SPAN) {
                $spans[$last][1] = $time;
            } else {
                $spans[] = [$time, $time];
            }
        }

        return $spans;
    }
}
