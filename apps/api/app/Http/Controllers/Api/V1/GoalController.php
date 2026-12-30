<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class GoalController extends Controller
{
    /**
     * List your goals.
     *
     * GET /api/v1/goals (v0.2)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a goal.
     *
     * POST /api/v1/goals (v0.2)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read a goal.
     *
     * GET /api/v1/goals/{goal_id} (v0.2)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a goal.
     *
     * PATCH /api/v1/goals/{goal_id} (v0.2)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a goal.
     *
     * DELETE /api/v1/goals/{goal_id} (v0.2)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Progress per period.
     *
     * GET /api/v1/goals/{goal_id}/progress (v0.2)
     */
    public function progress(): JsonResponse
    {
        return $this->notImplemented();
    }
}
