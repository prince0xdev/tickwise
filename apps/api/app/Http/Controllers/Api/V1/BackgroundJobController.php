<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class BackgroundJobController extends Controller
{
    /**
     * Follow a job.
     *
     * GET /api/v1/jobs/{job_id} (v0.2)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Cancel a job.
     *
     * POST /api/v1/jobs/{job_id}/cancel (v0.2)
     */
    public function cancel(): JsonResponse
    {
        return $this->notImplemented();
    }
}
