<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ProviderHookController extends Controller
{
    /**
     * Receive signed GitHub events.
     *
     * POST /api/v1/hooks/github (v0.3)
     */
    public function github(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Receive signed GitLab events.
     *
     * POST /api/v1/hooks/gitlab (v0.3)
     */
    public function gitlab(): JsonResponse
    {
        return $this->notImplemented();
    }
}
