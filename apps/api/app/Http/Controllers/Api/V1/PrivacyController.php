<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class PrivacyController extends Controller
{
    /**
     * Read your privacy rules.
     *
     * GET /api/v1/me/privacy (v0.1)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update your privacy rules.
     *
     * PATCH /api/v1/me/privacy (v0.1)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }
}
