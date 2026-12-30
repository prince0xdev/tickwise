<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Services\GithubSignIn;
use App\Services\Sessions;
use App\Services\TimeZones;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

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
        $timezone = TimeZones::current($request->query('timezone'));
        $zone = Validator::make(['timezone' => $timezone], ['timezone' => ['required', 'string', 'max:64', 'timezone:all_with_bc']]);

        // An unknown time zone must not stop someone from signing in.
        return redirect()->away($github->start($zone->passes() ? $timezone : null));
    }

    /**
     * Finish GitHub sign-in.
     *
     * GET /api/v1/auth/github/callback (v0.1)
     */
    public function callback(Request $request, GithubSignIn $github, Sessions $sessions): JsonResponse
    {
        $given = $request->validate(['code' => ['required', 'string'], 'state' => ['required', 'string']]);

        return $sessions->open($github->finish($given['code'], $given['state']));
    }
}
