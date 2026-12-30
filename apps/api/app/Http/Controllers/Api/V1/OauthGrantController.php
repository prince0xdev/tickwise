<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class OauthGrantController extends Controller
{
    /**
     * List the access you granted.
     *
     * GET /api/v1/oauth/grants (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Revoke an access.
     *
     * DELETE /api/v1/oauth/grants/{grant_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
