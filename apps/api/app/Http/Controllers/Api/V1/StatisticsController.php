<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\PeriodRequest;
use App\Services\ListPage;
use App\Services\Statistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StatisticsController extends Controller
{
    /** How many days each interval allows, so an answer keeps a reasonable size. */
    private const LONGEST = ['15m' => 31, 'hour' => 400, 'day' => 7320, 'week' => 7320, 'month' => 7320];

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
    public function timeline(PeriodRequest $request, Statistics $statistics): JsonResponse
    {
        $interval = $request->validate(['interval' => ['required', Rule::in(array_keys(self::LONGEST))]])['interval'];
        $period = $request->period();
        if ($period->length() > self::LONGEST[$interval]) {
            throw ApiException::invalid(__('This period is too long for this interval: :count days at most.', ['count' => self::LONGEST[$interval]]));
        }

        return response()->json(['interval' => $interval, 'points' => $statistics->timeline($request->user(), $period, $interval, $request->projectId())]);
    }

    /**
     * Breakdown by dimension.
     *
     * GET /api/v1/stats/breakdown (v0.1)
     */
    public function breakdown(PeriodRequest $request, Statistics $statistics): JsonResponse
    {
        $given = $request->validate(['by' => ['required', Rule::in(Statistics::DIMENSIONS)], 'limit' => ['nullable', 'integer', 'min:1']]);
        $limit = isset($given['limit']) ? (int) $given['limit'] : null;

        return response()->json(['by' => $given['by'], 'items' => $statistics->breakdown($request->user(), $request->period(), $given['by'], $request->projectId(), $limit)]);
    }

    /**
     * Computed durations.
     *
     * GET /api/v1/stats/durations (v0.1)
     */
    public function durations(PeriodRequest $request, Statistics $statistics): JsonResponse
    {
        $page = ListPage::fromRequest($request);

        return $this->page(...$page->cut($statistics->durations($request->user(), $request->period(), $request->projectId(), $page)));
    }
}
