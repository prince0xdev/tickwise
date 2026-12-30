<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ApiKeyController extends Controller
{
    /**
     * List your API keys.
     *
     * GET /api/v1/api-keys (v0.1)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create an API key, shown only once.
     *
     * POST /api/v1/api-keys (v0.1)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Revoke an API key.
     *
     * DELETE /api/v1/api-keys/{api_key_id} (v0.1)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
