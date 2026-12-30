<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ImportController extends Controller
{
    /**
     * Import a WakaTime export.
     *
     * POST /api/v1/imports/wakatime (v0.2)
     */
    public function wakatime(): JsonResponse
    {
        return $this->notImplemented();
    }
}
