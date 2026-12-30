<?php

namespace App\Http\Controllers;

use App\Http\Responses\Problem;
use Illuminate\Http\JsonResponse;

abstract class Controller
{
    /**
     * The answer of a route that is defined but not written yet, in the contract's error format.
     */
    protected function notImplemented(): JsonResponse
    {
        return Problem::make(request(), 501, 'not_implemented', __('This route is not written yet.'));
    }

    /**
     * One page of results.
     *
     * @param  iterable<mixed>  $data
     */
    protected function page(iterable $data, ?string $nextCursor = null): JsonResponse
    {
        return response()->json(['data' => $data, 'next_cursor' => $nextCursor]);
    }
}
