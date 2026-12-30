<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class WebhookDeliveryController extends Controller
{
    /**
     * See the deliveries.
     *
     * GET /api/v1/webhooks/{webhook_id}/deliveries (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Retry a delivery.
     *
     * POST /api/v1/webhooks/{webhook_id}/deliveries/{delivery_id}/retry (v1.0)
     */
    public function retry(): JsonResponse
    {
        return $this->notImplemented();
    }
}
