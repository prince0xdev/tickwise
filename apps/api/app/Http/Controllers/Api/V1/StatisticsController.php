<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\BreakdownRequest;
use App\Http\Requests\PeriodListRequest;
use App\Http\Requests\PeriodRequest;
use App\Http\Requests\TimelineRequest;
use App\Services\Statistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatisticsController extends Controller
{
    /**
     * Everything today's widgets need.
     *
     * GET /api/v1/stats/today (v0.1)
     */
    public function today(Request $request, Statistics $statistics): JsonResponse
    {
        return response()->json($statistics->today($request->user()));
    }

    /**
     * Totals for a period, with a comparison.
     *
     * GET /api/v1/stats/summary (v0.1)
     */
    public function summary(PeriodRequest $request, Statistics $statistics): JsonResponse
    {
        return response()->json($statistics->summary($request->user(), $request->period(), $request->projectId(), $request->boolean('compare')));
    }

    /**
     * Activity over time.
     *
     * GET /api/v1/stats/timeline (v0.1)
     */
    public function timeline(TimelineRequest $request, Statistics $statistics): JsonResponse
    {
        $interval = $request->validated('interval');

        return response()->json(['interval' => $interval, 'points' => $statistics->timeline($request->user(), $request->period(), $interval, $request->projectId())]);
    }

    /**
     * Breakdown by dimension.
     *
     * GET /api/v1/stats/breakdown (v0.1)
     */
    public function breakdown(BreakdownRequest $request, Statistics $statistics): JsonResponse
    {
        $by = $request->validated('by');

        return response()->json(['by' => $by, 'items' => $statistics->breakdown($request->user(), $request->period(), $by, $request->projectId(), $request->limit())]);
    }

    /**
     * Computed durations.
     *
     * GET /api/v1/stats/durations (v0.1)
     */
    public function durations(PeriodListRequest $request, Statistics $statistics): JsonResponse
    {
        $page = $request->listPage();

        return $this->page(...$page->cut($statistics->durations($request->user(), $request->period(), $request->projectId(), $page)));
    }
}
