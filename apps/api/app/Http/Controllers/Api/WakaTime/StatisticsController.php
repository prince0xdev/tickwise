<?php

namespace App\Http\Controllers\Api\WakaTime;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class StatisticsController extends Controller
{
    /**
     * Today's time, at the address wakatime-cli calls.
     *
     * GET /api/wakatime/v1/users/current/statusbar/today (v0.1)
     * GET /api/wakatime/v1/users/current/status_bar/today (v0.1)
     */
    public function today(): JsonResponse
    {
        return $this->notImplemented();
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
