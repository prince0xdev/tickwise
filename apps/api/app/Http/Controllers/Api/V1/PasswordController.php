<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class PasswordController extends Controller
{
    /**
     * Request a reset link.
     *
     * POST /api/v1/auth/password/forgot (v0.1)
     */
    public function forgot(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Change the password with a link.
     *
     * POST /api/v1/auth/password/reset (v0.1)
     */
    public function reset(): JsonResponse
    {
        return $this->notImplemented();
    }
}
