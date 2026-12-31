<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\RegisterRequest;
use App\Services\Accounts;
use App\Services\Sessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\App;

class RegistrationController extends Controller
{
    /**
     * Create an account.
     *
     * POST /api/v1/auth/register (v0.1)
     */
    public function store(RegisterRequest $request, Accounts $accounts, Sessions $sessions): JsonResponse
    {
        $given = $request->validated();
        $user = $accounts->register($given['email'], $given['username'], $given['password'], $given['locale'] ?? App::getLocale());

        return $sessions->open($user, 201);
    }
}
