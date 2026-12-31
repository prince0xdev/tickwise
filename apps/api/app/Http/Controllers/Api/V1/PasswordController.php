<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Services\Accounts;
use Illuminate\Http\Response;

class PasswordController extends Controller
{
    /**
     * Request a reset link.
     *
     * POST /api/v1/auth/password/forgot (v0.1)
     */
    public function forgot(ForgotPasswordRequest $request, Accounts $accounts): Response
    {
        $user = $accounts->having('email', $request->validated('email'))->first();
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
    public function reset(ResetPasswordRequest $request, Accounts $accounts): Response
    {
        $accounts->resetPassword($request->validated('token'), $request->validated('password'));

        return response()->noContent();
    }
}
