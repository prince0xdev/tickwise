<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class DailySummaryController extends Controller
{
    /**
     * Write the summary of a day.
     *
     * POST /api/v1/assistant/daily-summary (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }
}
