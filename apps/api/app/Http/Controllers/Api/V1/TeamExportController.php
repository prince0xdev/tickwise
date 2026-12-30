<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class TeamExportController extends Controller
{
    /**
     * Export the shared data.
     *
     * POST /api/v1/teams/{team_id}/exports (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }
}
