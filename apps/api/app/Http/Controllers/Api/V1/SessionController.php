<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckAccess;
use App\Services\Accounts;
use App\Services\Sessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;

class SessionController extends Controller
{
    /** The hash of a random password nobody has. */
    private const NOBODY = '$2y$12$kHM7RwLgF3n15fzrQQD6LetTwpHzsNULK9Bte55K/ANWVpjJAePq6';

    /**
     * Sign in.
     *
     * POST /api/v1/auth/login (v0.1)
     */
    public function store(Request $request, Accounts $accounts, Sessions $sessions): JsonResponse
    {
        $given = $request->validate(['email' => ['required', 'string'], 'password' => ['required', 'string']]);
        $user = $accounts->having('email', $given['email'])->first();
        // Always one calculation, so the time taken doesn't say if the address has an account.
        $matches = Hash::check($given['password'], $user?->password ?? self::NOBODY);
        if ($user?->password === null || ! $matches) {
            throw ApiException::invalid(__('Wrong address or password.'), 'invalid_credentials');
        }

        return $sessions->open($user);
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
