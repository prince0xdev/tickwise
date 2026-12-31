<?php

namespace App\Services;

use App\Enums\DurationSource;
use App\Enums\HeartbeatType;
use App\Models\Heartbeat;
use App\Models\Project;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Reads the time already calculated.
 *
 * The figures of agents stay at zero until v0.2 receives their sessions.
 */
class Statistics
{
    public const DIMENSIONS = ['project', 'language', 'editor', 'machine', 'branch', 'file', 'category'];

    /** The time shown on a project, as on the website. */
    public const PROJECT_DAYS = 30;

    /**
     * @return array<string, int>
     */
    public function totals(User $user, Period $period, ?string $projectId = null): array
    {
        return $this->withoutAgents((int) round((float) $this->daily($user, $period, 'project', $projectId)->sum('human_seconds')));
    }

    /**
     * @return array<string, int>
     */
    public function withoutAgents(int $humanSeconds): array
    {
        return ['human_seconds' => $humanSeconds, 'agent_seconds' => 0, 'agent_wall_seconds' => 0, 'ai_cost_usd' => 0];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function breakdown(User $user, Period $period, string $by, ?string $projectId = null, ?int $limit = null): array
    {
        $column = $by === 'project' ? 'project_id' : 'value';
        $rows = $this->daily($user, $period, $by, $projectId)->groupBy($column)->selectRaw("{$column} as item, sum(human_seconds) as seconds")->get();
        $total = (float) $rows->sum(fn (object $row) => (float) $row->seconds);
        $names = match ($by) {
            'project' => $user->projects()->pluck('name', 'id'),
            'machine' => $user->machines()->pluck('name', 'id'),
            default => null,
        };

        return $rows
            ->map(function (object $row) use ($names, $total): array {
                $label = $names === null ? $row->item : $names[$row->item ?? ''] ?? null;

                return [
                    'key' => $label === null ? 'unknown' : (string) $row->item,
                    'label' => $label ?? __('Unknown'),
                    'human_seconds' => (int) round((float) $row->seconds),
                    'agent_seconds' => 0,
                    'share' => $total > 0 ? round((float) $row->seconds / $total, 6) : 0,
                ];
            })
            ->sort(fn (array $a, array $b) => $b['human_seconds'] <=> $a['human_seconds'] ?: strcmp($a['label'], $b['label']))
            ->take($limit ?? PHP_INT_MAX)->values()->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function timeline(User $user, Period $period, string $interval, ?string $projectId = null): array
    {
        return match ($interval) {
            '15m' => $this->steps($user, $period, 900, $projectId),
            'hour' => $this->steps($user, $period, 3600, $projectId),
            default => $this->days($user, $period, $interval, $projectId),
        };
    }

    /**
     * @return array<string, mixed>
     */
    public function summary(User $user, Period $period, ?string $projectId = null, bool $compare = false): array
    {
        $days = collect($this->secondsByDay($user, $period, $projectId))->filter(fn (float $seconds) => round($seconds) > 0);
        $totals = $this->withoutAgents((int) round($days->sum()));
        $before = $compare ? $this->totals($user, $period->previous(), $projectId) : null;

        return [
            'from' => $period->from,
            'to' => $period->to,
            'totals' => $totals,
            'daily_average_seconds' => $days->isEmpty() ? 0 : (int) round($totals['human_seconds'] / $days->count()),
            'active_days' => $days->count(),
            'best_day' => $days->isEmpty() ? null : (string) $days->sortKeys()->sortDesc()->keys()->first(),
            // Nothing before is not a zero to compare with.
            'previous' => ($before['human_seconds'] ?? 0) > 0 ? $before : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function today(User $user): array
    {
        $settings = $user->settings;
        $today = Period::today($settings->timezone);
        $week = new Period(Period::addDays($today->from, -7), Period::addDays($today->from, -1), $today->timezone);

        return [
            'date' => $today->from,
            'totals' => $this->totals($user, $today),
            'average_human_seconds' => (int) round($this->totals($user, $week)['human_seconds'] / 7),
            'current_project' => $this->currentProject($user, $today, $settings->week_start),
            'projects' => $this->breakdown($user, $today, 'project'),
            'languages' => $this->breakdown($user, $today, 'language'),
            'hours' => $this->timeline($user, $today, '15m'),
            'active_ai_sessions' => 0,
            // Goals arrive with v0.2.
            'goals' => [],
            'updated_at' => now()->toIso8601ZuluString(),
        ];
    }

    /**
     * Blocks of work, oldest first. Midnight cuts them.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function durations(User $user, Period $period, ?string $projectId, ListPage $page): Collection
    {
        return DB::table('durations')->leftJoin('projects', 'projects.id', '=', 'durations.project_id')
            ->where('durations.user_id', $user->id)
            ->where('start_time', '>=', $period->start())->where('start_time', '<', $period->end())
            ->when($projectId, fn (Builder $query) => $query->where('durations.project_id', $projectId))
            ->orderBy('start_time')->orderBy('durations.id')->offset($page->offset)->limit($page->limit + 1)
            ->get(['start_time', 'end_time', 'projects.name as project', 'category', 'source'])
            ->map(fn (object $row) => [
                'start' => $this->instant((int) floor((float) $row->start_time)),
                'end' => $this->instant((int) floor((float) $row->end_time)),
                'seconds' => (int) round((float) $row->end_time - (float) $row->start_time),
                'project' => $row->project,
                'category' => $row->category,
                'source' => $row->source,
            ]);
    }

    /**
     * Every branch seen, even with a single heartbeat, which has no time yet.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function branches(User $user, Project $project, Period $period): Collection
    {
        $seconds = $this->secondsByValue($user, $period, 'branch', $project->id);

        return $this->seen($project, $period)
            ->where(fn (Builder $query) => $query->whereNotNull('branch')->orWhere('type', '!=', HeartbeatType::Domain->value))
            ->groupBy('branch')->selectRaw('branch, max(time) as last')->get()
            ->map(fn (object $row) => [
                'name' => $row->branch ?? __('Unknown'),
                'human_seconds' => $seconds[$row->branch ?? ''] ?? 0,
                'agent_seconds' => 0,
                'last_seen_at' => $this->instant((int) floor((float) $row->last)),
            ])
            ->sort(fn (array $a, array $b) => $b['human_seconds'] <=> $a['human_seconds'] ?: strcmp($a['name'], $b['name']))->values();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function files(User $user, Project $project, Period $period): Collection
    {
        $seconds = $this->secondsByValue($user, $period, 'file', $project->id);

        return $this->seen($project, $period)->where('type', HeartbeatType::File->value)
            ->groupBy('entity')->selectRaw('entity, max(language) as language')->get()
            ->map(fn (object $row) => [
                'path' => $row->entity,
                'language' => $row->language,
                'human_seconds' => $seconds[$row->entity] ?? 0,
                'agent_seconds' => 0,
            ])
            ->sort(fn (array $a, array $b) => $b['human_seconds'] <=> $a['human_seconds'] ?: strcmp($a['path'], $b['path']))->values();
    }

    private function daily(User $user, Period $period, string $dimension, ?string $projectId): Builder
    {
        return DB::table('daily_summaries')->where('user_id', $user->id)
            ->whereBetween('date', [$period->from, $period->to])->where('dimension', $dimension)
            ->when($projectId, fn (Builder $query) => $query->where('project_id', $projectId));
    }

    private function seen(Project $project, Period $period): Builder
    {
        return DB::table('heartbeats')->where('project_id', $project->id)->where('time', '>=', $period->start())->where('time', '<', $period->end());
    }

    /**
     * @return array<string, int>
     */
    private function secondsByValue(User $user, Period $period, string $dimension, string $projectId): array
    {
        return $this->daily($user, $period, $dimension, $projectId)->groupBy('value')->selectRaw('value, sum(human_seconds) as seconds')->get()
            ->mapWithKeys(fn (object $row) => [$row->value ?? '' => (int) round((float) $row->seconds)])->all();
    }

    /**
     * @return array<string, float>
     */
    private function secondsByDay(User $user, Period $period, ?string $projectId): array
    {
        return $this->daily($user, $period, 'project', $projectId)->groupBy('date')->selectRaw('date, sum(human_seconds) as seconds')->get()
            ->mapWithKeys(fn (object $row) => [substr((string) $row->date, 0, 10) => (float) $row->seconds])->all();
    }

    /**
     * Points by day, week or month. The first and the last ones stop at the edges of the period.
     *
     * @return list<array<string, mixed>>
     */
    private function days(User $user, Period $period, string $interval, ?string $projectId): array
    {
        $seconds = $this->secondsByDay($user, $period, $projectId);
        $firstDay = $user->settings->week_start === 'sunday' ? CarbonImmutable::SUNDAY : CarbonImmutable::MONDAY;
        $groups = [];
        foreach ($period->days() as $day) {
            $key = match ($interval) {
                'month' => substr($day, 0, 7),
                'week' => CarbonImmutable::parse($day, 'UTC')->startOfWeek($firstDay)->toDateString(),
                default => $day,
            };
            $groups[$key] ??= ['from' => $day, 'to' => $day, 'seconds' => 0.0];
            $groups[$key]['to'] = $day;
            $groups[$key]['seconds'] += $seconds[$day] ?? 0;
        }

        return array_values(array_map(fn (array $group) => $this->point(
            Period::midnight($group['from'], $period->timezone),
            Period::midnight(Period::addDays($group['to'], 1), $period->timezone),
            $group['seconds'],
        ), $groups));
    }

    /**
     * Points by hour or quarter of an hour.
     *
     * @return list<array<string, mixed>>
     */
    private function steps(User $user, Period $period, int $step, ?string $projectId): array
    {
        $start = $period->start();
        $end = $period->end();
        $durations = DB::table('durations')->where('user_id', $user->id)->where('source', DurationSource::Human->value)
            ->where('start_time', '>=', $start)->where('start_time', '<', $end)
            ->when($projectId, fn (Builder $query) => $query->where('project_id', $projectId))
            ->orderBy('start_time')->get(['start_time', 'end_time']);

        // A single day goes from 8:00 to 20:00, and widens if some work is earlier or later.
        if ($step === 900 && $period->from === $period->to) {
            $midnight = $start;
            $day = CarbonImmutable::parse($period->from, $period->timezone);
            $first = $day->setTime(8, 0)->getTimestamp();
            $last = $day->setTime(20, 0)->getTimestamp();
            foreach ($durations as $duration) {
                $first = min($first, $midnight + (int) floor(((float) $duration->start_time - $midnight) / 3600) * 3600);
                $last = max($last, $midnight + (int) ceil(((float) $duration->end_time - $midnight) / 3600) * 3600);
            }
            $start = $first;
            $end = min($last, $end);
        }

        $sums = array_fill(0, (int) ceil(($end - $start) / $step), 0.0);
        foreach ($durations as $duration) {
            $from = (float) $duration->start_time;
            $to = (float) $duration->end_time;
            for ($index = (int) floor(($from - $start) / $step); $index < count($sums) && $start + $index * $step < $to; $index++) {
                $sums[$index] += min($to, $start + ($index + 1) * $step) - max($from, $start + $index * $step);
            }
        }

        return array_map(fn (int $index, float $seconds) => $this->point(
            $start + $index * $step, min($end, $start + ($index + 1) * $step), $seconds,
        ), array_keys($sums), $sums);
    }

    /**
     * @return array<string, mixed>
     */
    private function point(int $start, int $end, float $seconds): array
    {
        return ['start' => $this->instant($start), 'end' => $this->instant($end), 'human_seconds' => (int) round($seconds), 'agent_seconds' => 0];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function currentProject(User $user, Period $today, string $weekStart): ?array
    {
        $last = Heartbeat::query()->with('project')->where('user_id', $user->id)->whereNotNull('project_id')
            ->where('time', '>=', $today->start())->where('time', '<', $today->end())->orderByDesc('time')->orderByDesc('id')->first();
        if ($last === null) {
            return null;
        }
        $monday = CarbonImmutable::parse($today->from, 'UTC')->startOfWeek($weekStart === 'sunday' ? CarbonImmutable::SUNDAY : CarbonImmutable::MONDAY)->toDateString();

        return [
            'id' => $last->project->id,
            'name' => $last->project->name,
            'branch' => $last->branch,
            'today_seconds' => $this->totals($user, $today, $last->project_id)['human_seconds'],
            'week_seconds' => $this->totals($user, new Period($monday, $today->to, $today->timezone), $last->project_id)['human_seconds'],
        ];
    }

    private function instant(int $time): string
    {
        return CarbonImmutable::createFromTimestampUTC($time)->toIso8601ZuluString();
    }
}
