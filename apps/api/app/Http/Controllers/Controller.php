<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

abstract class Controller
{
    /**
     * The answer of a route that is defined but not written yet, in the contract's error format.
     */
    protected function notImplemented(): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Not written yet',
            'status' => 501,
            'code' => 'not_implemented',
            'request_id' => (string) Str::uuid(),
        ], 501, ['Content-Type' => 'application/problem+json']);
    }
}
