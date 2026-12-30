<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class OauthAuthorizationController extends Controller
{
    /**
     * Ask for the user's consent.
     *
     * GET /api/v1/oauth/authorize (v1.0)
     */
    public function redirect(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * See what an app asks for.
     *
     * GET /api/v1/oauth/requests/{request_id} (v1.0)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Accept or refuse an app.
     *
     * POST /api/v1/oauth/requests/{request_id} (v1.0)
     */
    public function answer(): JsonResponse
    {
        return $this->notImplemented();
    }
}
