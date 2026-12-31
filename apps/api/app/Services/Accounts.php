<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Jobs\EraseAccount;
use App\Models\EmailVerification;
use App\Models\PasswordReset;
use App\Models\User;
use App\Notifications\ChangePassword;
use App\Notifications\ConfirmEmailAddress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Accounts
{
    public const USERNAME = '/^[a-z0-9_-]{3,30}$/i';

    /** The hash of a random password nobody has. */
    private const NOBODY = '$2y$12$kHM7RwLgF3n15fzrQQD6LetTwpHzsNULK9Bte55K/ANWVpjJAePq6';

    /**
     * Opens an account from the sign-up form, and sends the link that confirms its address.
     */
    public function register(string $email, string $username, string $password, string $locale): User
    {
        if ($this->having('email', $email)->exists()) {
            throw new ApiException(409, 'email_taken', __('An account already exists with this address.'));
        }
        if ($this->having('username', $username)->exists()) {
            throw new ApiException(409, 'username_taken', __('This username is already taken.'));
        }

        try {
            $user = $this->create(['email' => $email, 'username' => $username, 'password' => $password], ['locale' => $locale]);
        } catch (UniqueConstraintViolationException) {
            // Someone else took it since the check.
            throw new ApiException(409, 'account_taken', __('This address or this username is already taken.'));
        }
        $this->sendConfirmation($user);

        return $user;
    }

    public function withPassword(string $email, string $password): User
    {
        $user = $this->having('email', $email)->first();
        // Always one calculation, so the time taken doesn't say if the address has an account.
        $matches = Hash::check($password, $user?->password ?? self::NOBODY);
        if ($user?->password === null || ! $matches) {
            throw ApiException::invalid(__('Wrong address or password.'), 'invalid_credentials');
        }

        return $user;
    }

    /**
     * @param  array<string, mixed>  $given
     * @param  bool  $signedIn  With a session, not with a key
     */
    public function update(User $user, array $given, bool $signedIn): void
    {
        foreach (['username', 'email'] as $field) {
            if (isset($given[$field]) && $this->having($field, $given[$field])->whereKeyNot($user->id)->exists()) {
                throw ValidationException::withMessages([$field => __($field === 'email' ? 'An account already exists with this address.' : 'This username is already taken.')]);
            }
        }

        $movesAddress = isset($given['email']) && $given['email'] !== $user->email;
        if ($movesAddress) {
            $this->allowNewAddress($user, $signedIn);
        }
        DB::transaction(function () use ($user, $given, $movesAddress): void {
            $user->fill($given);
            if ($movesAddress) {
                $user->forceFill(['email_verified_at' => null]);
                // A link sent to the old address must not open the account any more.
                PasswordReset::query()->where('user_id', $user->id)->delete();
            }
            $user->save();
        });
        if ($movesAddress) {
            $this->sendConfirmation($user);
        }
    }

    /**
     * From now on nobody can sign in, and the address is free again. The data follows, in the queue.
     */
    public function erase(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $user->accessTokens()->delete();
            $user->apiKeys()->delete();
            $user->forceFill([
                'username' => "deleted-{$user->id}", 'email' => "deleted-{$user->id}@invalid", 'name' => null, 'avatar_url' => null,
                'password' => null, 'github_id' => null, 'email_verified_at' => null,
            ])->save();
        });
        EraseAccount::dispatch($user->id);
    }

    /**
     * @param  array<string, mixed>  $profile
     * @param  array<string, mixed>  $settings
     */
    public function create(array $profile, array $settings): User
    {
        return DB::transaction(function () use ($profile, $settings): User {
            $user = new User;
            $user->forceFill($profile)->save();
            $user->settings()->create($settings);

            return $user;
        });
    }

    /**
     * "Ada" and "ada" are the same person.
     *
     * @return Builder<User>
     */
    public function having(string $column, string $value): Builder
    {
        return User::query()->whereRaw("lower({$column}) = ?", [Str::lower($value)]);
    }

    public function sendConfirmation(User $user): void
    {
        $token = Str::random(48);
        EmailVerification::query()->updateOrCreate(
            ['user_id' => $user->id],
            ['email' => $user->email, 'token_hash' => hash('sha256', $token), 'expires_at' => now()->addDays(3)],
        );
        $user->notify(new ConfirmEmailAddress($token));
    }

    public function sendPasswordLink(User $user): void
    {
        $token = Str::random(48);
        PasswordReset::query()->updateOrCreate(
            ['user_id' => $user->id],
            ['token_hash' => hash('sha256', $token), 'expires_at' => now()->addHour()],
        );
        $user->notify(new ChangePassword($token));
    }

    public function confirmEmail(string $token): void
    {
        DB::transaction(function () use ($token): void {
            $proof = EmailVerification::query()->with('user')->where('token_hash', hash('sha256', $token))->where('expires_at', '>', now())->lockForUpdate()->first();
            // The address may have changed since: the link only proves the one it was sent to.
            if ($proof === null || $proof->email !== $proof->user->email) {
                throw ApiException::invalid(__('This link is unknown or has expired.'));
            }
            $proof->user->forceFill(['email_verified_at' => now()])->save();
            $proof->delete();
        });
    }

    /**
     * A new password closes every session.
     */
    public function resetPassword(string $token, string $password): void
    {
        DB::transaction(function () use ($token, $password): void {
            $reset = PasswordReset::query()->with('user')->where('token_hash', hash('sha256', $token))->where('expires_at', '>', now())->lockForUpdate()->first();
            if ($reset === null) {
                throw ApiException::invalid(__('This link is unknown or has expired.'));
            }
            $reset->user->update(['password' => $password]);
            $reset->user->accessTokens()->delete();
            $reset->delete();
        });
    }

    /**
     * The address can change the password: a key must not be enough to take an account.
     */
    private function allowNewAddress(User $user, bool $signedIn): void
    {
        if (! $signedIn) {
            throw new ApiException(403, 'session_required', __('Sign in on the website for this.'));
        }
        $key = "new-address:{$user->id}";
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw new ApiException(429, 'too_many_requests', __('Too many requests. Try again a little later.'), ['Retry-After' => (string) RateLimiter::availableIn($key)]);
        }
        RateLimiter::hit($key, 3600);
    }
}
