<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class CustomRuleController extends Controller
{
    /**
     * List your rules.
     *
     * GET /api/v1/rules (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a rule.
     *
     * POST /api/v1/rules (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a rule.
     *
     * PATCH /api/v1/rules/{rule_id} (v0.3)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a rule.
     *
     * DELETE /api/v1/rules/{rule_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Preview a rule's effect without changing anything.
     *
     * POST /api/v1/rules/preview (v0.3)
     */
    public function preview(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Apply the rules to past activity.
     *
     * POST /api/v1/rules/apply (v0.3)
     */
    public function apply(): JsonResponse
    {
        return $this->notImplemented();
    }
}
