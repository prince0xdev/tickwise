<?php

namespace App\Services;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class Sessions
{
    /**
     * Opens a session of the website. Its token is only known here: the database keeps a hash.
     */
    public function open(User $user, int $status = 200): JsonResponse
    {
        $token = 'twsess_'.Str::random(48);
        $session = $user->accessTokens()->create([
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addDays(config('tickwise.session_days')),
        ]);

        return response()->json([
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $session->expires_at->toIso8601ZuluString(),
            'user' => new UserResource($user),
        ], $status);
    }
}
