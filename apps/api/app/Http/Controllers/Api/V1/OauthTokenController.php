<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class OauthTokenController extends Controller
{
    /**
     * Get or refresh a token.
     *
     * POST /api/v1/oauth/token (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Revoke a token.
     *
     * POST /api/v1/oauth/revoke (v1.0)
     */
    public function revoke(): JsonResponse
    {
        return $this->notImplemented();
    }
}
