<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class RegistrationController extends Controller
{
    /**
     * Create an account.
     *
     * POST /api/v1/auth/register (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }
}
