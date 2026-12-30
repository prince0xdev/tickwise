<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class SystemController extends Controller
{
    /**
     * Instance status.
     *
     * GET /api/v1/health (v0.1)
     */
    public function health(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Instance version and options.
     *
     * GET /api/v1/meta (v0.1)
     */
    public function meta(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Recognized languages.
     *
     * GET /api/v1/languages (v0.1)
     */
    public function languages(): JsonResponse
    {
        return $this->notImplemented();
    }
}
