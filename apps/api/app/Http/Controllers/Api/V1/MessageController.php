<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class MessageController extends Controller
{
    /**
     * Ask a question, with a streamed answer.
     *
     * POST /api/v1/assistant/conversations/{conversation_id}/messages (v0.3)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }
}
