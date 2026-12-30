<?php

namespace App\Http\Middleware;

use App\Enums\ApiScope;
use App\Exceptions\ApiException;
use App\Models\AccessToken;
use App\Models\ApiKey;
use App\Models\User;
use Closure;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Who may call a route, as the contract says:
 *
 * - "access:session": only the website, for a signed-in person
 * - "access:stats:read": the website too, or a key with this permission
 * - "access:wakatime,stats:read": a key with this permission, sent the way WakaTime's tools do
 */
class CheckAccess implements AuthenticatesRequests
{
    public const SESSION = 'access_token';

    public function handle(Request $request, Closure $next, string $access, ?string $scope = null): Response
    {
        if ($access === 'wakatime') {
            $user = $this->userOfKey($this->basicSecret($request), $scope);
        } else {
            $user = $this->userOfSession($request) ?? $this->userOfKey($request->header('X-API-Key') ?? $request->bearerToken(), $access);
        }
        Auth::setUser($user);

        return $next($request);
    }

    private function userOfSession(Request $request): ?User
    {
        $token = $request->bearerToken();
        if ($token === null || $request->hasHeader('X-API-Key')) {
            return null;
        }
        $session = AccessToken::query()->with('user')->where('token_hash', hash('sha256', $token))->where('expires_at', '>', now())->first();
        $request->attributes->set(self::SESSION, $session);

        return $session?->user;
    }

    private function userOfKey(?string $secret, string $access): User
    {
        $key = $secret === null || $secret === '' ? null : ApiKey::query()->with('user')
            ->where('secret_hash', hash('sha256', $secret))
            ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->first();
        if ($key === null) {
            throw new ApiException(401, 'unauthenticated', __('Missing or invalid key or session.'));
        }
        if ($access === 'session') {
            throw new ApiException(403, 'session_required', __('Sign in on the website for this.'));
        }
        if (! $key->scopes->contains(ApiScope::from($access))) {
            throw new ApiException(403, 'missing_scope', __('This key does not have the permission :scope.', ['scope' => $access]));
        }
        // Once a minute is precise enough, and avoids a write for each request.
        if ($key->last_used_at === null || $key->last_used_at->lt(now()->subMinute())) {
            $key->forceFill(['last_used_at' => now()])->save();
        }

        return $key->user;
    }

    /**
     * "Basic" followed by the key alone, or by the key as a user name.
     */
    private function basicSecret(Request $request): ?string
    {
        if (! preg_match('/^Basic (\S+)$/i', (string) $request->header('Authorization'), $match)) {
            return null;
        }

        return preg_replace('/:$/', '', (string) base64_decode($match[1]));
    }
}
