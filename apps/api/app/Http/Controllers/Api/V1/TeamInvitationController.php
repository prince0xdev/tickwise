<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamInvitationController extends Controller
{
    /**
     * List the invitations.
     *
     * GET /api/v1/teams/{team_id}/invitations (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Invite someone.
     *
     * POST /api/v1/teams/{team_id}/invitations (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Cancel an invitation.
     *
     * DELETE /api/v1/teams/{team_id}/invitations/{invitation_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
