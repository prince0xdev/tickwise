<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Accounts;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class EmailVerificationController extends Controller
{
    /**
     * Verify the email address.
     *
     * POST /api/v1/auth/email/verify (v0.1)
     */
    public function store(Request $request, Accounts $accounts): Response
    {
        $accounts->confirmEmail($request->validate(['token' => ['required', 'string']])['token']);

        return response()->noContent();
    }
}
