<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class HeartbeatController extends Controller
{
    /**
     * Send a heartbeat.
     *
     * POST /api/v1/heartbeats (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * List your heartbeats.
     *
     * GET /api/v1/heartbeats (v0.1)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete the heartbeats of a period.
     *
     * DELETE /api/v1/heartbeats (v0.1)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Send up to 100 heartbeats.
     *
     * POST /api/v1/heartbeats/batch (v0.1)
     */
    public function storeBatch(): JsonResponse
    {
        return $this->notImplemented();
    }
}
