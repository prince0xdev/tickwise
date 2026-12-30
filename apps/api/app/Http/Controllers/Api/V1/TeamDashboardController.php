<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamDashboardController extends Controller
{
    /**
     * List the dashboards.
     *
     * GET /api/v1/teams/{team_id}/dashboards (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a dashboard.
     *
     * POST /api/v1/teams/{team_id}/dashboards (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a dashboard.
     *
     * PUT /api/v1/teams/{team_id}/dashboards/{dashboard_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a dashboard.
     *
     * DELETE /api/v1/teams/{team_id}/dashboards/{dashboard_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Statistics shared with consent.
     *
     * GET /api/v1/teams/{team_id}/dashboards/{dashboard_id}/stats (v1.0)
     */
    public function statistics(): JsonResponse
    {
        return $this->notImplemented();
    }
}
