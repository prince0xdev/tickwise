<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class EmailVerificationController extends Controller
{
    /**
     * Verify the email address.
     *
     * POST /api/v1/auth/email/verify (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }
}
