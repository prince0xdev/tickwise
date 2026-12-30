<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class OtlpController extends Controller
{
    /**
     * Receive OpenTelemetry metrics.
     *
     * POST /api/v1/otlp/v1/metrics (v0.2)
     */
    public function metrics(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Receive OpenTelemetry events.
     *
     * POST /api/v1/otlp/v1/logs (v0.2)
     */
    public function logs(): JsonResponse
    {
        return $this->notImplemented();
    }
}
