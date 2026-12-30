<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AccountController extends Controller
{
    /**
     * Read your account.
     *
     * GET /api/v1/me (v0.1)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update your account.
     *
     * PATCH /api/v1/me (v0.1)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete your account and its data.
     *
     * DELETE /api/v1/me (v0.1)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
