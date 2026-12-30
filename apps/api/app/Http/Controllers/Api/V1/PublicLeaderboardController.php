<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class PublicLeaderboardController extends Controller
{
    /**
     * See the public leaderboard.
     *
     * GET /api/v1/leaderboards/public (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Check whether you take part in the public leaderboard.
     *
     * GET /api/v1/leaderboards/public/participation (v0.3)
     */
    public function showParticipation(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Join or leave.
     *
     * PUT /api/v1/leaderboards/public/participation (v0.3)
     */
    public function updateParticipation(): JsonResponse
    {
        return $this->notImplemented();
    }
}
