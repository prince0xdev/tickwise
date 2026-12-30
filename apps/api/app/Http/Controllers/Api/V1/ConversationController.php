<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ConversationController extends Controller
{
    /**
     * List your conversations.
     *
     * GET /api/v1/assistant/conversations (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Start a conversation.
     *
     * POST /api/v1/assistant/conversations (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read a conversation.
     *
     * GET /api/v1/assistant/conversations/{conversation_id} (v0.3)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a conversation.
     *
     * DELETE /api/v1/assistant/conversations/{conversation_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
