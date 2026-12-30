<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamController extends Controller
{
    /**
     * List your teams.
     *
     * GET /api/v1/teams (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a team.
     *
     * POST /api/v1/teams (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read a team.
     *
     * GET /api/v1/teams/{team_id} (v1.0)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Rename a team.
     *
     * PATCH /api/v1/teams/{team_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a team (owner).
     *
     * DELETE /api/v1/teams/{team_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Accept an invitation.
     *
     * POST /api/v1/teams/join (v1.0)
     */
    public function join(): JsonResponse
    {
        return $this->notImplemented();
    }
}
