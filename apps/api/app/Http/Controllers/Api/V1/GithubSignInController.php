<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class GithubSignInController extends Controller
{
    /**
     * Start GitHub sign-in.
     *
     * GET /api/v1/auth/github/redirect (v0.1)
     */
    public function redirect(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Finish GitHub sign-in.
     *
     * GET /api/v1/auth/github/callback (v0.1)
     */
    public function callback(): JsonResponse
    {
        return $this->notImplemented();
    }
}
