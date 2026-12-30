<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ExportController extends Controller
{
    /**
     * List your exports.
     *
     * GET /api/v1/exports (v0.2)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Request an export.
     *
     * POST /api/v1/exports (v0.2)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Follow an export and get its link.
     *
     * GET /api/v1/exports/{export_id} (v0.2)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }
}
