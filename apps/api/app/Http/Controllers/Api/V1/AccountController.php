<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\JobKind;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckAccess;
use App\Http\Resources\BackgroundJobResource;
use App\Http\Resources\UserResource;
use App\Jobs\EraseAccount;
use App\Models\BackgroundJob;
use App\Services\Accounts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AccountController extends Controller
{
    /**
     * Read your account.
     *
     * GET /api/v1/me (v0.1)
     */
    public function show(Request $request): JsonResponse
    {
        return response()->json(new UserResource($request->user()));
    }

    /**
     * Update your account.
     *
     * PATCH /api/v1/me (v0.1)
     */
    public function update(Request $request, Accounts $accounts): JsonResponse
    {
        $user = $request->user();
        $given = $request->validate([
            'username' => ['sometimes', 'required', 'string', 'regex:'.Accounts::USERNAME],
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255'],
        ]);
        foreach (['username', 'email'] as $field) {
            if (isset($given[$field]) && $accounts->having($field, $given[$field])->whereKeyNot($user->id)->exists()) {
                throw ValidationException::withMessages([$field => __($field === 'email' ? 'An account already exists with this address.' : 'This username is already taken.')]);
            }
        }

        $movesAddress = isset($given['email']) && $given['email'] !== $user->email;
        if ($movesAddress) {
            $this->allowNewAddress($request);
        }
        DB::transaction(function () use ($user, $given, $movesAddress): void {
            $user->fill($given);
            if ($movesAddress) {
                $user->forceFill(['email_verified_at' => null]);
                // A link sent to the old address must not open the account any more.
                DB::table('password_resets')->where('user_id', $user->id)->delete();
            }
            $user->save();
        });
        if ($movesAddress) {
            $accounts->sendConfirmation($user);
        }

        return response()->json(new UserResource($user));
    }

    /**
     * Delete your account and its data.
     *
     * DELETE /api/v1/me (v0.1)
     */
    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        DB::transaction(function () use ($user): void {
            // From now on nobody can sign in, and the address is free again. The data follows, in the queue.
            $user->accessTokens()->delete();
            $user->apiKeys()->delete();
            $user->forceFill([
                'username' => "deleted-{$user->id}", 'email' => "deleted-{$user->id}@invalid", 'name' => null, 'avatar_url' => null,
                'password' => null, 'github_id' => null, 'email_verified_at' => null,
            ])->save();
        });
        EraseAccount::dispatch($user->id);

        // Not saved: it would be erased with the account, and nobody could read it any more.
        $job = (new BackgroundJob)->forceFill(['id' => (string) Str::uuid7(), 'kind' => JobKind::Recompute, 'created_at' => now()]);

        return response()->json(new BackgroundJobResource($job), 202);
    }

    /**
     * The address can change the password: a key must not be enough to take an account.
     */
    private function allowNewAddress(Request $request): void
    {
        if ($request->attributes->get(CheckAccess::SESSION) === null) {
            throw new ApiException(403, 'session_required', __('Sign in on the website for this.'));
        }
        $key = 'new-address:'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw new ApiException(429, 'too_many_requests', __('Too many requests. Try again a little later.'), ['Retry-After' => (string) RateLimiter::availableIn($key)]);
        }
        RateLimiter::hit($key, 3600);
    }
}
