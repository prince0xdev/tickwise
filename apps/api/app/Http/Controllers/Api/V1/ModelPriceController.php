<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ModelPriceController extends Controller
{
    /**
     * Dated model prices.
     *
     * GET /api/v1/ai/model-prices (v0.2)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }
}
