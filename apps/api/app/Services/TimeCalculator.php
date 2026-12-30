<?php

namespace App\Services;

use App\Enums\DurationSource;
use App\Enums\HeartbeatType;
use App\Models\User;
use App\Models\UserSetting;
use Illuminate\Support\Facades\DB;

/**
 * Turns heartbeats into time, as packages/core/src/duration.ts does.
 *
 * The gap between two heartbeats counts if it doesn't exceed the idle delay, and goes to the first one.
 * Days start at midnight where the person is. The heartbeats are the truth: everything here can be calculated again.
 */
class TimeCalculator
{
    /** How many days of heartbeats are in memory at once. */
    private const DAYS_AT_ONCE = 7;

    /**
     * @param  list<array{float, float}>|null  $spans  The instants that changed. Without them, everything is calculated again.
     */
    public function recalculate(User $user, ?array $spans = null): void
    {
        DB::transaction(function () use ($user, $spans): void {
            // One calculation at a time for each person.
            $settings = UserSetting::query()->whereKey($user->id)->lockForUpdate()->first() ?? new UserSetting;
            $zone = $settings->timezone;
            $delay = $settings->idle_timeout_minutes * 60;

            // Elsewhere than on PostgreSQL, writing a time locks its project: always in the order of the receiver.
            if (DB::connection()->getDriverName() !== 'pgsql') {
                DB::table('projects')->where('user_id', $user->id)->orderBy('id')->sharedLock()->pluck('id');
            }

            if ($spans === null) {
                $edges = DB::table('heartbeats')->where('user_id', $user->id)->selectRaw('min(time) as first, max(time) as last')->first();
                DB::table('durations')->where('user_id', $user->id)->where('source', DurationSource::Human->value)->delete();
                DB::table('daily_summaries')->where('user_id', $user->id)->delete();
                $spans = $edges->first === null ? [] : [[(float) $edges->first, (float) $edges->last]];
            }
            // A heartbeat changes the gap before it and the gap after it, maybe on the next day.
            foreach ($spans as [$first, $last]) {
                $this->rebuild($user->id, new Period(Period::dayOf($first - $delay, $zone), Period::dayOf($last + $delay, $zone), $zone), $delay);
            }
        }, 3);
    }

    private function rebuild(string $userId, Period $period, int $delay): void
    {
        DB::table('durations')->where('user_id', $userId)->where('source', DurationSource::Human->value)
            ->where('start_time', '>=', $period->start())->where('start_time', '<', $period->end())->delete();
        DB::table('daily_summaries')->where('user_id', $userId)->whereBetween('date', [$period->from, $period->to])->delete();

        $day = $period->from;
        while ($day <= $period->to) {
            // Jumps over the days without work.
            $next = DB::table('heartbeats')->where('user_id', $userId)
                ->where('time', '>=', Period::midnight($day, $period->timezone) - $delay)->where('time', '<', $period->end())->min('time');
            if ($next === null) {
                break;
            }
            $from = max($day, Period::dayOf((float) $next, $period->timezone));
            $to = min(Period::addDays($from, self::DAYS_AT_ONCE - 1), $period->to);
            $this->fill($userId, new Period($from, $to, $period->timezone), $delay);
            $day = Period::addDays($to, 1);
        }
    }

    private function fill(string $userId, Period $period, int $delay): void
    {
        $days = $period->days();
        $midnights = array_map(fn (string $day) => Period::midnight($day, $period->timezone), [...$days, Period::addDays($period->to, 1)]);
        $beats = DB::table('heartbeats')->where('user_id', $userId)
            ->where('time', '>=', $midnights[0] - $delay)->where('time', '<=', end($midnights) + $delay)
            ->orderBy('time')->orderBy('id')
            ->get(['time', 'project_id', 'type', 'category', 'language', 'editor', 'machine_id', 'branch', 'entity']);

        $durations = [];
        $sums = [];
        $index = 0;
        for ($i = 0; $i < count($beats) - 1; $i++) {
            $beat = $beats[$i];
            $start = (float) $beat->time;
            $end = (float) $beats[$i + 1]->time;
            if ($end <= $start || $end - $start > $delay) {
                continue;
            }
            // Midnight cuts a gap in two: each day keeps its own time.
            while ($index < count($days) - 1 && $midnights[$index + 1] <= $start) {
                $index++;
            }
            for ($at = $index; $at < count($days) && $midnights[$at] < $end; $at++) {
                $from = max($start, $midnights[$at]);
                $to = min($end, $midnights[$at + 1]);
                if ($to <= $from) {
                    continue;
                }
                $this->add($sums, $days[$at], $beat, $to - $from);
                $last = array_key_last($durations);
                if ($last !== null && $durations[$last]['day'] === $at && $durations[$last]['end_time'] === $from
                    && $durations[$last]['project_id'] === $beat->project_id && $durations[$last]['category'] === $beat->category) {
                    $durations[$last]['end_time'] = $to;
                } else {
                    $durations[] = ['day' => $at, 'project_id' => $beat->project_id, 'start_time' => $from, 'end_time' => $to, 'category' => $beat->category];
                }
            }
        }

        foreach (array_chunk($durations, 500) as $chunk) {
            DB::table('durations')->insert(array_map(fn (array $duration) => [
                'user_id' => $userId,
                'project_id' => $duration['project_id'],
                'start_time' => $this->decimal($duration['start_time']),
                'end_time' => $this->decimal($duration['end_time']),
                'category' => $duration['category'],
                'source' => DurationSource::Human->value,
            ], $chunk));
        }
        foreach (array_chunk(array_values($sums), 500) as $chunk) {
            DB::table('daily_summaries')->insert(array_map(
                fn (array $sum) => [...$sum, 'user_id' => $userId, 'human_seconds' => $this->decimal($sum['human_seconds'])], $chunk,
            ));
        }
    }

    /**
     * @param  array<string, array<string, mixed>>  $sums
     */
    private function add(array &$sums, string $day, object $beat, float $seconds): void
    {
        $values = [
            'project' => null,
            'language' => $beat->language,
            'editor' => $beat->editor,
            // Its identifier, because a machine can change its name.
            'machine' => $beat->machine_id,
            'branch' => $beat->branch,
            'file' => $beat->entity,
            'category' => $beat->category,
        ];
        foreach ($values as $dimension => $value) {
            // A website has no language and no branch: that is not an unknown one.
            if ($value === null && $beat->type === HeartbeatType::Domain->value && in_array($dimension, ['language', 'branch'], true)) {
                continue;
            }
            $key = json_encode([$day, $beat->project_id, $dimension, $value]);
            $sums[$key] ??= ['date' => $day, 'project_id' => $beat->project_id, 'dimension' => $dimension, 'value' => $value, 'human_seconds' => 0.0];
            $sums[$key]['human_seconds'] += $seconds;
        }
    }

    private function decimal(float $seconds): string
    {
        return number_format($seconds, 6, '.', '');
    }
}
