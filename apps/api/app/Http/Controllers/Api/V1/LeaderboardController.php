<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class LeaderboardController extends Controller
{
    /**
     * List your private leaderboards.
     *
     * GET /api/v1/leaderboards (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a private leaderboard.
     *
     * POST /api/v1/leaderboards (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a leaderboard.
     *
     * DELETE /api/v1/leaderboards/{leaderboard_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * See a private leaderboard.
     *
     * GET /api/v1/leaderboards/{leaderboard_id}/ranking (v0.3)
     */
    public function ranking(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Invite by email.
     *
     * POST /api/v1/leaderboards/{leaderboard_id}/invitations (v0.3)
     */
    public function invite(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Join with an invitation.
     *
     * POST /api/v1/leaderboards/join (v0.3)
     */
    public function join(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Leave a leaderboard.
     *
     * DELETE /api/v1/leaderboards/{leaderboard_id}/members/me (v0.3)
     */
    public function leave(): JsonResponse
    {
        return $this->notImplemented();
    }
}
