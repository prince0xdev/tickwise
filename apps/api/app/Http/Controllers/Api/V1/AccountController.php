<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\JobKind;
use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckAccess;
use App\Http\Requests\UpdateAccountRequest;
use App\Http\Resources\BackgroundJobResource;
use App\Http\Resources\UserResource;
use App\Models\BackgroundJob;
use App\Services\Accounts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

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
    public function update(UpdateAccountRequest $request, Accounts $accounts): JsonResponse
    {
        $user = $request->user();
        $accounts->update($user, $request->validated(), $request->attributes->get(CheckAccess::SESSION) !== null);

        return response()->json(new UserResource($user));
    }

    /**
     * Delete your account and its data.
     *
     * DELETE /api/v1/me (v0.1)
     */
    public function destroy(Request $request, Accounts $accounts): JsonResponse
    {
        $accounts->erase($request->user());

        // Not saved: it would be erased with the account, and nobody could read it any more.
        $job = (new BackgroundJob)->forceFill(['id' => (string) Str::uuid7(), 'kind' => JobKind::Recompute, 'created_at' => now()]);

        return response()->json(new BackgroundJobResource($job), 202);
    }
}
