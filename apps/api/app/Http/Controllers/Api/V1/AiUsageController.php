<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AiUsageController extends Controller
{
    /**
     * Send up to 100 token events.
     *
     * POST /api/v1/ai/usage/batch (v0.2)
     */
    public function storeBatch(): JsonResponse
    {
        return $this->notImplemented();
    }
}
