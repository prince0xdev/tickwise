<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AssistantProviderController extends Controller
{
    /**
     * Read the model provider.
     *
     * GET /api/v1/assistant/provider (v0.3)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Choose the model provider.
     *
     * PUT /api/v1/assistant/provider (v0.3)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Remove the provider and its key.
     *
     * DELETE /api/v1/assistant/provider (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
