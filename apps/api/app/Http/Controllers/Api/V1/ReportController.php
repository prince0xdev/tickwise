<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ReportController extends Controller
{
    /**
     * Read how often emails are sent.
     *
     * GET /api/v1/reports/settings (v0.3)
     */
    public function showSettings(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Change how often emails are sent.
     *
     * PATCH /api/v1/reports/settings (v0.3)
     */
    public function updateSettings(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Preview a report.
     *
     * POST /api/v1/reports/preview (v0.3)
     */
    public function preview(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Unsubscribe in one click.
     *
     * POST /api/v1/reports/unsubscribe (v0.3)
     */
    public function unsubscribe(): JsonResponse
    {
        return $this->notImplemented();
    }
}
