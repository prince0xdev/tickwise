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
            $new = $this->save($user, $beats);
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
        // The names are made first, each on its own: two batches sent together would wait for each other, or not see what the other made.
        $projectTimes = $this->timesBy('project', $new);
        $projects = [];
        foreach ($projectTimes as $name => $times) {
            $projects[$name] = $this->projectNamed($user, (string) $name, $times);
        }
        $machines = $this->machinesNamed($user, $this->timesBy('machine', $new));
        DB::transaction(fn () => $this->insert($user, $new, $this->touchProjects($user, $projects, $projectTimes), $this->touchMachines($machines, $new)), 3);

        return $new;
    }

    /**
     * @param  array<string, array<string, mixed>>  $new
     * @param  array<string, string>  $projects
     * @param  array<string, string>  $machines
     */
    private function insert(User $user, array $new, array $projects, array $machines): void
    {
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
    }

    /**
     * Moves the dates of the projects, and follows a merge that ran meanwhile.
     *
     * @param  array<string, string>  $found  Identifiers by name
     * @param  array<string, array{Carbon, Carbon}>  $times
     * @return array<string, string> Identifiers by name
     */
    private function touchProjects(User $user, array $found, array $times): array
    {
        // The calculation of time refers to these projects. On PostgreSQL, this lock lets it do so.
        $lock = DB::connection()->getDriverName() === 'pgsql' ? 'for no key update' : true;
        // Locked in the same order everywhere.
        $locked = Project::query()->whereKey(array_unique(array_values($found)))->orderBy('id')->lock($lock)->get()->keyBy('id');
        foreach ($found as $name => $id) {
            if (! $locked->has($id)) {
                $found[$name] = $this->projectNamed($user, (string) $name, $times[$name]);
                $locked[$found[$name]] ??= Project::query()->lock($lock)->findOrFail($found[$name]);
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
     * @param  array<string, array{Carbon, Carbon}>  $times
     * @return array<string, string> Identifiers by name
     */
    private function machinesNamed(User $user, array $times): array
    {
        $found = [];
        foreach ($times as $name => [, $last]) {
            Machine::query()->insertOrIgnore([
                'id' => (string) Str::uuid7(), 'user_id' => $user->id, 'reported_name' => (string) $name, 'name' => (string) $name,
                'last_seen_at' => $last, 'created_at' => now(), 'updated_at' => now(),
            ]);
            $found[$name] = $user->machines()->where('reported_name', (string) $name)->sole()->id;
        }

        return $found;
    }

    /**
     * @param  array<string, string>  $found  Identifiers by name
     * @param  array<string, array<string, mixed>>  $beats
     * @return array<string, string> Identifiers by name
     */
    private function touchMachines(array $found, array $beats): array
    {
        $names = array_flip($found);
        foreach (Machine::query()->whereKey(array_values($found))->orderBy('id')->lockForUpdate()->get() as $machine) {
            $own = collect($beats)->where('machine', (string) $names[$machine->id])->sortBy(fn (array $beat) => (float) $beat['time']);
            $last = Carbon::createFromTimestamp((int) $own->last()['time']);
            if ($last->gte($machine->last_seen_at)) {
                $machine->fill(['last_seen_at' => $last, 'editor' => $own->whereNotNull('editor')->last()['editor'] ?? $machine->editor])->save();
            }
        }

        return $found;
    }

    /**
     * When each name was first and last seen, in the order of the names.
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

        ksort($times, SORT_STRING);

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
