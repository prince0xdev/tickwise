<?php

use App\Enums\ApiScope;
use App\Models\Heartbeat;
use App\Models\User;
use App\Notifications\ChangePassword;
use App\Notifications\ConfirmEmailAddress;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

beforeEach(fn () => Notification::fake());

$ada = ['email' => 'ada@example.com', 'username' => 'ada', 'password' => 'a long password'];

it('creates an account, signs in and signs out', function () use ($ada) {
    $this->postJson('/api/v1/auth/register', [...$ada, 'locale' => 'fr'])->assertCreated()->assertJson(['token_type' => 'Bearer', 'user' => ['username' => 'ada', 'email_verified' => false]]);
    $user = User::query()->sole();
    expect($user->settings->locale)->toBe('fr');
    Notification::assertSentTo($user, ConfirmEmailAddress::class);

    $token = $this->postJson('/api/v1/auth/login', ['email' => 'ADA@example.com', 'password' => $ada['password']])->assertOk()['access_token'];
    expect(DB::table('access_tokens')->pluck('token_hash'))->toContain(hash('sha256', $token))->not->toContain($token);
    $this->postJson('/api/v1/auth/logout', [], ['Authorization' => "Bearer {$token}"])->assertNoContent();
    $this->getJson('/api/v1/me', ['Authorization' => "Bearer {$token}"])->assertUnauthorized();
});

it('refuses an address or a username already taken, whatever the capitals', function () use ($ada) {
    User::factory()->create(['email' => 'ada@example.com', 'username' => 'ada']);

    $this->postJson('/api/v1/auth/register', [...$ada, 'email' => 'Ada@Example.com', 'username' => 'other'])->assertConflict()->assertJson(['code' => 'email_taken']);
    $this->postJson('/api/v1/auth/register', [...$ada, 'email' => 'other@example.com', 'username' => 'ADA'])->assertConflict()->assertJson(['code' => 'username_taken']);
});

it('refuses a new account when sign-ups are closed', function () use ($ada) {
    config(['tickwise.registration_open' => false]);

    $this->postJson('/api/v1/auth/register', $ada)->assertUnprocessable()->assertJson(['code' => 'registration_closed']);
    expect(User::query()->count())->toBe(0);
});

it('gives the same answer to a wrong password, an unknown address and a GitHub account', function () {
    $github = User::factory()->create(['password' => null]);
    foreach ([User::factory()->create()->email, 'nobody@example.com', $github->email] as $email) {
        $this->postJson('/api/v1/auth/login', ['email' => $email, 'password' => 'wrong'])->assertUnprocessable()->assertJson(['code' => 'invalid_credentials']);
    }
});

it('changes a forgotten password once, and closes the sessions', function () {
    $user = User::factory()->create();
    $session = sessionOf($user);
    $this->postJson('/api/v1/auth/password/forgot', ['email' => 'nobody@example.com'])->assertNoContent();
    Notification::assertNothingSent();
    $this->postJson('/api/v1/auth/password/forgot', ['email' => $user->email])->assertNoContent();

    $token = null;
    Notification::assertSentTo($user, ChangePassword::class, function (ChangePassword $sent) use ($user, &$token) {
        $token = $sent->token;

        return $sent->toMail($user)->actionUrl === "http://localhost:3000/password?token={$token}";
    });
    $body = ['token' => $token, 'password' => 'another long password'];
    $this->postJson('/api/v1/auth/password/reset', $body)->assertNoContent();
    $this->postJson('/api/v1/auth/password/reset', $body)->assertUnprocessable();
    $this->getJson('/api/v1/me', $session)->assertUnauthorized();
    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'another long password'])->assertOk();
});

it('refuses a password link that has expired', function () {
    $user = User::factory()->create();
    $this->postJson('/api/v1/auth/password/forgot', ['email' => $user->email]);
    $token = Notification::sent($user, ChangePassword::class)->sole()->token;

    $this->travel(61)->minutes();
    $this->postJson('/api/v1/auth/password/reset', ['token' => $token, 'password' => 'another long password'])->assertUnprocessable();
});

it('confirms the address the link was sent to, and no other', function () {
    $user = User::factory()->unverified()->create();
    $session = sessionOf($user);
    $this->patchJson('/api/v1/me', ['email' => 'first@example.com'], $session)->assertOk();
    $first = Notification::sent($user, ConfirmEmailAddress::class)->last()->token;
    $this->patchJson('/api/v1/me', ['email' => 'second@example.com'], $session)->assertOk();
    $second = Notification::sent($user, ConfirmEmailAddress::class)->last()->token;

    $this->postJson('/api/v1/auth/email/verify', ['token' => $first])->assertUnprocessable();
    $this->getJson('/api/v1/me', $session)->assertJson(['email_verified' => false]);
    $this->postJson('/api/v1/auth/email/verify', ['token' => $second])->assertNoContent();
    $this->getJson('/api/v1/me', $session)->assertJson(['email' => 'second@example.com', 'email_verified' => true]);
});

it('cancels a password link when the address changes', function () {
    $user = User::factory()->create();
    $this->postJson('/api/v1/auth/password/forgot', ['email' => $user->email]);
    $token = Notification::sent($user, ChangePassword::class)->sole()->token;
    $this->patchJson('/api/v1/me', ['email' => 'new@example.com'], sessionOf($user))->assertOk();

    $this->postJson('/api/v1/auth/password/reset', ['token' => $token, 'password' => 'another long password'])->assertUnprocessable();
});

it('does not let a key change the address, which could change the password', function () {
    $user = User::factory()->create();
    $key = keyOf($user, ApiScope::AccountWrite);

    $this->patchJson('/api/v1/me', ['name' => 'Ada'], $key)->assertOk()->assertJson(['name' => 'Ada']);
    $this->patchJson('/api/v1/me', ['email' => 'thief@example.com'], $key)->assertForbidden();
    expect($user->fresh()->email)->toBe($user->email);
});

it('refuses the username of someone else in the profile', function () {
    User::factory()->create(['username' => 'ada']);

    $this->patchJson('/api/v1/me', ['username' => 'Ada'], sessionOf(User::factory()->create()))->assertUnprocessable()->assertJsonPath('errors.0.field', 'username');
});

it('writes to a person in their language', function () {
    $user = User::factory()->create();
    $user->settings()->create(['locale' => 'fr']);
    app()->setLocale($user->fresh()->preferredLocale());

    expect((new ChangePassword('abc'))->toMail($user)->subject)->toBe('Changez votre mot de passe');
});

it('erases an account and leaves the others', function () {
    [$user, $other] = User::factory()->count(2)->create();
    Heartbeat::factory()->for($user)->create();
    Heartbeat::factory()->for($other)->create();
    $session = sessionOf($user);

    $this->deleteJson('/api/v1/me', [], $session)->assertAccepted()->assertJson(['kind' => 'recompute', 'status' => 'queued']);

    $this->getJson('/api/v1/me', $session)->assertUnauthorized();
    expect(User::query()->pluck('id')->all())->toBe([$other->id])->and(Heartbeat::query()->sole()->user_id)->toBe($other->id);
});

it('tries an email again when the email server is down', function (string $notification) {
    $job = new SendQueuedNotifications(User::factory()->create(), new $notification('token'), ['mail']);

    expect($job->tries)->toBe(5)->and($job->backoff())->toBe([10, 60, 300, 900]);
})->with([ChangePassword::class, ConfirmEmailAddress::class]);
