<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class SettingsController extends Controller
{
    /**
     * Read your settings.
     *
     * GET /api/v1/me/settings (v0.1)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update your settings.
     *
     * PATCH /api/v1/me/settings (v0.1)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }
}
