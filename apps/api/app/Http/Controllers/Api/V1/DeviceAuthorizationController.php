<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class DeviceAuthorizationController extends Controller
{
    /**
     * Start signing in from VS Code.
     *
     * POST /api/v1/auth/device (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Approve a device from the website.
     *
     * POST /api/v1/auth/device/approve (v0.1)
     */
    public function approve(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Get the key after approval.
     *
     * POST /api/v1/auth/device/token (v0.1)
     */
    public function token(): JsonResponse
    {
        return $this->notImplemented();
    }
}
