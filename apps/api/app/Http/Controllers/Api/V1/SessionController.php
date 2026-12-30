<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class SessionController extends Controller
{
    /**
     * Sign in.
     *
     * POST /api/v1/auth/login (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Close the session.
     *
     * POST /api/v1/auth/logout (v0.1)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
