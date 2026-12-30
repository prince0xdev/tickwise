<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ExternalDurationController extends Controller
{
    /**
     * List external durations.
     *
     * GET /api/v1/external-durations (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Add up to 1,000 durations.
     *
     * POST /api/v1/external-durations/batch (v0.3)
     */
    public function storeBatch(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete an external duration.
     *
     * DELETE /api/v1/external-durations/{duration_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
