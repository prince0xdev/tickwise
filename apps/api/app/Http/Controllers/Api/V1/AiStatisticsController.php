<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AiStatisticsController extends Controller
{
    /**
     * Summary of AI activity.
     *
     * GET /api/v1/ai/summary (v0.2)
     */
    public function summary(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Estimated costs and prices used.
     *
     * GET /api/v1/ai/costs (v0.2)
     */
    public function costs(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Human, AI and unknown lines.
     *
     * GET /api/v1/ai/attribution (v0.2)
     */
    public function attribution(): JsonResponse
    {
        return $this->notImplemented();
    }
}
