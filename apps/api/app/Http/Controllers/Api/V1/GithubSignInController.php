<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\GithubCallbackRequest;
use App\Services\GithubSignIn;
use App\Services\Sessions;
use App\Services\TimeZones;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class GithubSignInController extends Controller
{
    /**
     * Start GitHub sign-in.
     *
     * GET /api/v1/auth/github/redirect (v0.1)
     */
    public function redirect(Request $request, GithubSignIn $github): RedirectResponse
    {
        if (! $github->isOn()) {
            throw ApiException::notFound();
        }

        // An unknown time zone must not stop someone from signing in.
        return redirect()->away($github->start(TimeZones::known($request->query('timezone'))));
    }

    /**
     * Finish GitHub sign-in.
     *
     * GET /api/v1/auth/github/callback (v0.1)
     */
    public function callback(GithubCallbackRequest $request, GithubSignIn $github, Sessions $sessions): JsonResponse
    {
        return $sessions->open($github->finish($request->validated('code'), $request->validated('state')));
    }
}
