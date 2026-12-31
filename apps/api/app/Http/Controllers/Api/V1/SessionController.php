<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckAccess;
use App\Http\Requests\LoginRequest;
use App\Services\Accounts;
use App\Services\Sessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SessionController extends Controller
{
    /**
     * Sign in.
     *
     * POST /api/v1/auth/login (v0.1)
     */
    public function store(LoginRequest $request, Accounts $accounts, Sessions $sessions): JsonResponse
    {
        return $sessions->open($accounts->withPassword($request->validated('email'), $request->validated('password')));
    }

    /**
     * Close the session.
     *
     * POST /api/v1/auth/logout (v0.1)
     */
    public function destroy(Request $request): Response
    {
        $request->attributes->get(CheckAccess::SESSION)->delete();

        return response()->noContent();
    }
}
