<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class WebhookController extends Controller
{
    /**
     * List your webhooks.
     *
     * GET /api/v1/webhooks (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a webhook, with its secret shown once.
     *
     * POST /api/v1/webhooks (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a webhook.
     *
     * PATCH /api/v1/webhooks/{webhook_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a webhook.
     *
     * DELETE /api/v1/webhooks/{webhook_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Send a test event.
     *
     * POST /api/v1/webhooks/{webhook_id}/test (v1.0)
     */
    public function test(): JsonResponse
    {
        return $this->notImplemented();
    }
}
