<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Services\Accounts;
use App\Services\Sessions;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;

class RegistrationController extends Controller
{
    /**
     * Create an account.
     *
     * POST /api/v1/auth/register (v0.1)
     */
    public function store(Request $request, Accounts $accounts, Sessions $sessions): JsonResponse
    {
        if (! config('tickwise.registration_open')) {
            throw ApiException::invalid(__('Sign-ups are closed on this server.'), 'registration_closed');
        }
        $given = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'username' => ['required', 'string', 'regex:'.Accounts::USERNAME],
            'password' => ['required', 'string', 'min:12', 'max:255'],
            'locale' => ['nullable', 'in:fr,en'],
        ]);
        if ($accounts->having('email', $given['email'])->exists()) {
            throw new ApiException(409, 'email_taken', __('An account already exists with this address.'));
        }
        if ($accounts->having('username', $given['username'])->exists()) {
            throw new ApiException(409, 'username_taken', __('This username is already taken.'));
        }

        try {
            $user = $accounts->create(
                ['email' => $given['email'], 'username' => $given['username'], 'password' => $given['password']],
                ['locale' => $given['locale'] ?? App::getLocale()],
            );
        } catch (UniqueConstraintViolationException) {
            // Someone else took it since the check.
            throw new ApiException(409, 'account_taken', __('This address or this username is already taken.'));
        }
        $accounts->sendConfirmation($user);

        return $sessions->open($user, 201);
    }
}
