<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamAiController extends Controller
{
    /**
     * The team's AI costs.
     *
     * GET /api/v1/teams/{team_id}/ai/costs (v1.0)
     */
    public function costs(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read the AI budget.
     *
     * GET /api/v1/teams/{team_id}/ai/budget (v1.0)
     */
    public function showBudget(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Set the budget and its alerts.
     *
     * PUT /api/v1/teams/{team_id}/ai/budget (v1.0)
     */
    public function updateBudget(): JsonResponse
    {
        return $this->notImplemented();
    }
}
