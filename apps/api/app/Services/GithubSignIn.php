<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

class GithubSignIn
{
    public function __construct(private readonly Accounts $accounts) {}

    public function isOn(): bool
    {
        return filled(config('services.github.client_id')) && filled(config('services.github.client_secret'));
    }

    /**
     * GitHub's page, with a state that works once and for 10 minutes.
     */
    public function start(?string $timezone): string
    {
        $state = Str::random(40);
        Cache::put($this->key($state), ['timezone' => $timezone], now()->addMinutes(10));

        return 'https://github.com/login/oauth/authorize?'.http_build_query([
            'client_id' => config('services.github.client_id'),
            'redirect_uri' => $this->callback(),
            'scope' => 'user:email',
            'state' => $state,
        ]);
    }

    public function finish(string $code, string $state): User
    {
        $started = Cache::pull($this->key($state));
        if ($started === null) {
            throw ApiException::invalid(__('This sign-in is unknown or has expired.'));
        }
        [$profile, $email] = $this->read($code);

        $known = User::query()->where('github_id', (string) $profile['id'])->first();
        if ($known !== null) {
            return $known;
        }
        $same = $this->accounts->having('email', $email)->first();
        if ($same !== null) {
            return $this->join($same, $profile);
        }
        if (! config('tickwise.registration_open')) {
            throw ApiException::invalid(__('Sign-ups are closed on this server.'), 'registration_closed');
        }

        try {
            return $this->accounts->create([
                'username' => $this->freeUsername((string) $profile['login']),
                'email' => $email,
                'email_verified_at' => now(),
                'github_id' => (string) $profile['id'],
                'name' => $this->text($profile['name'] ?? null, 255),
                'avatar_url' => $this->text($profile['avatar_url'] ?? null, 2048),
            ], ['locale' => App::getLocale(), 'timezone' => $started['timezone'] ?? 'UTC']);
        } catch (UniqueConstraintViolationException) {
            throw ApiException::invalid(__('This address or this username is already taken.'), 'email_taken');
        }
    }

    /**
     * An account is only joined when its address is verified on both sides. GitHub's already is.
     *
     * @param  array<string, mixed>  $profile
     */
    private function join(User $user, array $profile): User
    {
        if ($user->email_verified_at === null || $user->github_id !== null) {
            throw ApiException::invalid(__('An account already exists with this address.'), 'email_taken');
        }
        $user->forceFill(['github_id' => (string) $profile['id'], 'avatar_url' => $user->avatar_url ?? $this->text($profile['avatar_url'] ?? null, 2048)])->save();

        return $user;
    }

    /**
     * The person's GitHub profile and their main address, if GitHub verified it.
     *
     * @return array{array<string, mixed>, string}
     */
    private function read(string $code): array
    {
        try {
            $token = Http::asForm()->acceptJson()->connectTimeout(3)->timeout(10)->post('https://github.com/login/oauth/access_token', [
                'client_id' => config('services.github.client_id'),
                'client_secret' => config('services.github.client_secret'),
                'code' => $code,
                'redirect_uri' => $this->callback(),
            ])->throw()->json('access_token');
            // GitHub refuses a false code with a 200.
            if (! is_string($token)) {
                throw $this->failed();
            }
            $github = fn () => Http::withToken($token)->accept('application/vnd.github+json')->withUserAgent('Tickwise')->connectTimeout(3)->timeout(10)
                ->retry([200, 500], when: fn (Throwable $exception) => $exception instanceof ConnectionException || ($exception instanceof RequestException && $exception->response->serverError()));
            $profile = $github()->get('https://api.github.com/user')->throw()->json();
            $emails = $github()->get('https://api.github.com/user/emails')->throw()->json();
        } catch (ConnectionException|RequestException $exception) {
            report($exception);
            throw $this->failed();
        }
        $email = collect($emails)->first(fn (array $email) => $email['primary'] && $email['verified'])['email'] ?? null;
        if ($email === null) {
            throw ApiException::invalid(__('Verify your main email address on GitHub first.'), 'email_not_verified');
        }

        return [$profile, $email];
    }

    private function freeUsername(string $login): string
    {
        $base = Str::padRight(Str::substr((string) preg_replace('/[^a-z0-9_-]/i', '', $login), 0, 24), 3, '0');
        $name = $base;
        while ($this->accounts->having('username', $name)->exists()) {
            $name = $base.'-'.random_int(100, 99999);
        }

        return $name;
    }

    private function text(mixed $value, int $limit): ?string
    {
        return is_string($value) && $value !== '' ? Str::substr($value, 0, $limit) : null;
    }

    private function failed(): ApiException
    {
        return ApiException::invalid(__('GitHub did not accept this sign-in. Try again.'), 'github_failed');
    }

    private function key(string $state): string
    {
        return 'github-sign-in:'.hash('sha256', $state);
    }

    private function callback(): string
    {
        return config('tickwise.site_url').'/api/session/github/callback';
    }
}
