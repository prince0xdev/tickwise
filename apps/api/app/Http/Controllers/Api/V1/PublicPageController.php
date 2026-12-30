<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class PublicPageController extends Controller
{
    /**
     * See a public profile.
     *
     * GET /api/v1/public/users/{username} (v0.3)
     */
    public function profile(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Show a badge or a chart.
     *
     * GET /api/v1/public/embeds/{token}.svg (v0.3)
     */
    public function embed(): JsonResponse
    {
        return $this->notImplemented();
    }
}
