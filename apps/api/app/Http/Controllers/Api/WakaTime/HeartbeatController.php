<?php

namespace App\Http\Controllers\Api\WakaTime;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class HeartbeatController extends Controller
{
    /**
     * Send a heartbeat.
     *
     * POST /api/wakatime/v1/users/current/heartbeats (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Send several heartbeats.
     *
     * POST /api/wakatime/v1/users/current/heartbeats.bulk (v0.1)
     */
    public function storeBulk(): JsonResponse
    {
        return $this->notImplemented();
    }
}
