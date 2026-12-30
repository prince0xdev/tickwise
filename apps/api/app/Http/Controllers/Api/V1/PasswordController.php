<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Accounts;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PasswordController extends Controller
{
    /**
     * Request a reset link.
     *
     * POST /api/v1/auth/password/forgot (v0.1)
     */
    public function forgot(Request $request, Accounts $accounts): Response
    {
        $given = $request->validate(['email' => ['required', 'string', 'email']]);
        $user = $accounts->having('email', $given['email'])->first();
        // The same answer for an unknown address: we don't say who has an account.
        if ($user !== null) {
            $accounts->sendPasswordLink($user);
        }

        return response()->noContent();
    }

    /**
     * Change the password with a link.
     *
     * POST /api/v1/auth/password/reset (v0.1)
     */
    public function reset(Request $request, Accounts $accounts): Response
    {
        $given = $request->validate(['token' => ['required', 'string'], 'password' => ['required', 'string', 'min:12', 'max:255']]);
        $accounts->resetPassword($given['token'], $given['password']);

        return response()->noContent();
    }
}
