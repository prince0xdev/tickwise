<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['services.github' => ['client_id' => 'id', 'client_secret' => 'secret']]);
    Http::preventStrayRequests();
});

function fakeGithub(array $profile = [], bool $verified = true): void
{
    Http::fake([
        'github.com/login/oauth/access_token' => Http::response(['access_token' => 'gho_test']),
        'api.github.com/user/emails' => Http::response([['email' => 'other@example.com', 'primary' => false, 'verified' => true], ['email' => 'ada@example.com', 'primary' => true, 'verified' => $verified]]),
        'api.github.com/user' => Http::response(['id' => 42, 'login' => 'ada', 'name' => 'Ada', 'avatar_url' => 'https://avatars.example.com/42', ...$profile]),
    ]);
}

function githubState(string $query = ''): string
{
    $location = test()->get("/api/v1/auth/github/redirect{$query}")->assertRedirect()->headers->get('Location');
    parse_str(parse_url($location, PHP_URL_QUERY), $given);
    expect($location)->toStartWith('https://github.com/login/oauth/authorize?')->and($given['redirect_uri'])->toBe('http://localhost:3000/api/session/github/callback');

    return $given['state'];
}

it('creates an account the first time, then finds it again', function () {
    fakeGithub();
    User::factory()->create(['username' => 'Ada']);

    $made = $this->getJson('/api/v1/auth/github/callback?code=abc&state='.githubState('?timezone=Europe/Kiev'))->assertOk()->assertJson(['user' => ['email' => 'ada@example.com', 'email_verified' => true]]);
    expect($made['user']['username'])->toStartWith('ada-')->and(User::query()->findOrFail($made['user']['id'])->settings->timezone)->toBe('Europe/Kyiv');

    $this->getJson('/api/v1/auth/github/callback?code=abc&state='.githubState())->assertOk()->assertJsonPath('user.id', $made['user']['id']);
});

it('accepts a state once, and for 10 minutes', function () {
    fakeGithub();
    [$used, $late] = [githubState(), githubState()];

    $this->getJson("/api/v1/auth/github/callback?code=abc&state={$used}")->assertOk();
    $this->getJson("/api/v1/auth/github/callback?code=abc&state={$used}")->assertUnprocessable();
    $this->travel(11)->minutes();
    $this->getJson("/api/v1/auth/github/callback?code=abc&state={$late}")->assertUnprocessable();
});

it('joins an account only when its address is verified on both sides', function (bool $here, bool $there, string $code) {
    fakeGithub(verified: $there);
    $user = User::factory()->create(['email' => 'ada@example.com', 'email_verified_at' => $here ? now() : null]);
    $answer = $this->getJson('/api/v1/auth/github/callback?code=abc&state='.githubState());

    if ($code === '') {
        $answer->assertOk()->assertJsonPath('user.id', $user->id);
    } else {
        $answer->assertUnprocessable()->assertJson(['code' => $code]);
    }
    expect(User::query()->count())->toBe(1)->and($user->fresh()->github_id)->toBe($code === '' ? '42' : null);
})->with([[true, true, ''], [false, true, 'email_taken'], [true, false, 'email_not_verified']]);

it('refuses a new person when sign-ups are closed, and a code GitHub refuses', function () {
    fakeGithub();
    config(['tickwise.registration_open' => false]);
    $this->getJson('/api/v1/auth/github/callback?code=abc&state='.githubState())->assertUnprocessable()->assertJson(['code' => 'registration_closed']);
});

it('says when GitHub refuses the code', function () {
    Http::fake(['github.com/login/oauth/access_token' => Http::response(['error' => 'bad_verification_code'])]);

    $this->getJson('/api/v1/auth/github/callback?code=false&state='.githubState())->assertUnprocessable()->assertJson(['code' => 'github_failed']);
});

it('does not exist without a GitHub app', function () {
    config(['services.github.client_id' => null]);

    $this->get('/api/v1/auth/github/redirect')->assertNotFound();
});

it('asks GitHub again after a passing failure, but never sends the code twice', function () {
    Http::fake([
        'github.com/login/oauth/access_token' => Http::response(['access_token' => 'gho_test']),
        'api.github.com/user/emails' => Http::response([['email' => 'ada@example.com', 'primary' => true, 'verified' => true]]),
        'api.github.com/user' => Http::sequence()->pushStatus(502)->push(['id' => 42, 'login' => 'ada']),
    ]);

    $this->getJson('/api/v1/auth/github/callback?code=abc&state='.githubState())->assertOk();

    Http::assertSentCount(4);
    expect(Http::recorded(fn ($request) => str_contains($request->url(), 'access_token')))->toHaveCount(1);
});
