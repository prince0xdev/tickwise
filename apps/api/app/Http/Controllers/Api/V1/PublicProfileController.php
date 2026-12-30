<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class PublicProfileController extends Controller
{
    /**
     * Read the public profile settings.
     *
     * GET /api/v1/me/public-profile (v0.3)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Choose what is public.
     *
     * PATCH /api/v1/me/public-profile (v0.3)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }
}
