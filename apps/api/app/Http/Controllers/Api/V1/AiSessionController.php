<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AiSessionController extends Controller
{
    /**
     * Create or update an agent session.
     *
     * PUT /api/v1/ai/sessions (v0.2)
     */
    public function upsert(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * List agent sessions.
     *
     * GET /api/v1/ai/sessions (v0.2)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read a session.
     *
     * GET /api/v1/ai/sessions/{session_id} (v0.2)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }
}
