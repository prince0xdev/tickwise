<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class EmbedController extends Controller
{
    /**
     * List your badges and charts.
     *
     * GET /api/v1/embeds (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a badge or a chart.
     *
     * POST /api/v1/embeds (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Turn off a badge or a chart.
     *
     * DELETE /api/v1/embeds/{embed_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
