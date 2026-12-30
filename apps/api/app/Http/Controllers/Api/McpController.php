<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class McpController extends Controller
{
    /**
     * Read-only MCP server (JSON-RPC).
     *
     * POST /api/mcp (v0.3)
     */
    public function handle(): JsonResponse
    {
        return $this->notImplemented();
    }
}
