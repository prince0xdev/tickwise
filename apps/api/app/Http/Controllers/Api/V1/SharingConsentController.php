<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class SharingConsentController extends Controller
{
    /**
     * See what you share.
     *
     * GET /api/v1/teams/{team_id}/consent (v1.0)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Choose what you share.
     *
     * PUT /api/v1/teams/{team_id}/consent (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Stop all sharing.
     *
     * DELETE /api/v1/teams/{team_id}/consent (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
