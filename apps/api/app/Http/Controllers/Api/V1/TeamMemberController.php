<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamMemberController extends Controller
{
    /**
     * List the members.
     *
     * GET /api/v1/teams/{team_id}/members (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Change a role.
     *
     * PATCH /api/v1/teams/{team_id}/members/{user_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Remove a member.
     *
     * DELETE /api/v1/teams/{team_id}/members/{user_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
