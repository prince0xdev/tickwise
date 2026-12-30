<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\EmailVerification;
use App\Models\PasswordReset;
use App\Models\User;
use App\Notifications\ChangePassword;
use App\Notifications\ConfirmEmailAddress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Accounts
{
    public const USERNAME = '/^[a-z0-9_-]{3,30}$/i';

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
}
