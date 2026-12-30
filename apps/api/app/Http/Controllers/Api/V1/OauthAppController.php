<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class OauthAppController extends Controller
{
    /**
     * List your apps.
     *
     * GET /api/v1/oauth/apps (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create an app.
     *
     * POST /api/v1/oauth/apps (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update an app.
     *
     * PATCH /api/v1/oauth/apps/{app_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete an app.
     *
     * DELETE /api/v1/oauth/apps/{app_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Replace the secret.
     *
     * POST /api/v1/oauth/apps/{app_id}/secret (v1.0)
     */
    public function renewSecret(): JsonResponse
    {
        return $this->notImplemented();
    }
}
