<?php

namespace App\Http\Controllers\Api\WakaTime;

use App\Http\Controllers\Controller;
use App\Services\Period;
use App\Services\Statistics;
use App\Services\WakatimeHeartbeat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatisticsController extends Controller
{
    /**
     * Today's time, at the address wakatime-cli calls.
     *
     * GET /api/wakatime/v1/users/current/statusbar/today (v0.1)
     * GET /api/wakatime/v1/users/current/status_bar/today (v0.1)
     */
    public function today(Request $request, Statistics $statistics, WakatimeHeartbeat $wakatime): JsonResponse
    {
        $user = $request->user();
        $today = Period::today($user->settings->timezone);
        $parts = fn (string $by) => array_map(function (array $item) use ($wakatime): array {
            $time = $wakatime->time($item['human_seconds']);

            return ['name' => $item['label'], ...$time, 'seconds' => $time['total_seconds'] % 60, 'percent' => round($item['share'] * 100, 2)];
        }, $statistics->breakdown($user, $today, $by));

        // Only the person's own time: an agent's is another clock, and these tools have a single one.
        return response()->json(['data' => [
            'grand_total' => $wakatime->time($statistics->totals($user, $today)['human_seconds']),
            'categories' => $parts('category'),
            'projects' => $parts('project'),
            'languages' => $parts('language'),
            'editors' => $parts('editor'),
            'machines' => $parts('machine'),
            'operating_systems' => [],
            'dependencies' => [],
            'range' => [
                'date' => $today->from, 'text' => 'Today', 'timezone' => $today->timezone,
                'start' => now()->setTimestamp($today->start())->toIso8601ZuluString(), 'end' => now()->setTimestamp($today->end() - 1)->toIso8601ZuluString(),
            ],
        ]]);
    }

    /**
     * Activity per day.
     *
     * GET /api/wakatime/v1/users/current/summaries (v0.2)
     */
    public function summaries(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Statistics for a period.
     *
     * GET /api/wakatime/v1/users/current/stats/{range} (v0.2)
     */
    public function range(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * List the projects.
     *
     * GET /api/wakatime/v1/users/current/projects (v0.2)
     */
    public function projects(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Total time.
     *
     * GET /api/wakatime/v1/users/current/all_time_since_today (v0.2)
     */
    public function allTime(): JsonResponse
    {
        return $this->notImplemented();
    }
}
