<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class StatisticsController extends Controller
{
    /**
     * Everything today's widgets need.
     *
     * GET /api/v1/stats/today (v0.1)
     */
    public function today(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Totals for a period, with a comparison.
     *
     * GET /api/v1/stats/summary (v0.1)
     */
    public function summary(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Activity over time.
     *
     * GET /api/v1/stats/timeline (v0.1)
     */
    public function timeline(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Breakdown by dimension.
     *
     * GET /api/v1/stats/breakdown (v0.1)
     */
    public function breakdown(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Computed durations.
     *
     * GET /api/v1/stats/durations (v0.1)
     */
    public function durations(): JsonResponse
    {
        return $this->notImplemented();
    }
}
