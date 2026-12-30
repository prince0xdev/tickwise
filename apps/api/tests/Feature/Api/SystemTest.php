<?php

use Illuminate\Support\Facades\Queue;

it('says that everything works', function () {
    $this->getJson('/api/v1/health')->assertOk()->assertExactJson(['status' => 'ok', 'database' => 'ok', 'queue' => 'ok']);
});

it('says what is down, and still answers', function () {
    Queue::shouldReceive('size')->andThrow(new RuntimeException('down'));

    $this->getJson('/api/v1/health')->assertOk()->assertExactJson(['status' => 'degraded', 'database' => 'ok', 'queue' => 'down']);
});

it('says if sign-ups and GitHub are open', function () {
    config(['tickwise.registration_open' => false, 'services.github' => ['client_id' => 'id', 'client_secret' => 'secret']]);

    $this->getJson('/api/v1/meta')->assertOk()->assertJson(['registration_open' => false, 'github_sign_in' => true]);
});

it('gives the languages page by page', function () {
    $first = $this->getJson('/api/v1/languages?limit=20')->assertOk()->assertJsonCount(20, 'data');
    $this->getJson('/api/v1/languages?limit=20&cursor='.urlencode($first['next_cursor']))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('next_cursor', null);

    $this->getJson('/api/v1/languages?cursor=nonsense')->assertUnprocessable();
});

it('refuses in the format of the contract, in the language asked', function () {
    $this->postJson('/api/v1/auth/login', [], ['Accept-Language' => 'fr-FR,fr;q=0.9'])->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJson(['status' => 422, 'code' => 'validation_failed', 'title' => 'Données invalides', 'errors' => [
            ['field' => 'email', 'code' => 'required', 'message' => 'Le champ adresse e-mail est obligatoire.'],
        ]]);
});

it('never shows the cause of a failure', function () {
    Route::get('api/broken', fn () => throw new RuntimeException('secret detail'))->middleware('api');

    $answer = $this->getJson('/api/broken')->assertInternalServerError()->assertJson(['code' => 'internal']);
    expect($answer->getContent())->not->toContain('secret detail');
});

it('has a French text for each English one', function () {
    $french = json_decode(file_get_contents(lang_path('fr.json')), true);
    $rules = require lang_path('fr/validation.php');
    $used = [];
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(app_path())) as $file) {
        if ($file->getExtension() === 'php') {
            $code = file_get_contents($file->getPathname());
            // The words of each __(…), even when it holds a choice between two.
            preg_match_all("/__\(((?:[^()']|'(?:[^'\\\\]|\\\\.)*')+)/", $code, $calls);
            foreach ($calls[1] as $call) {
                preg_match_all("/'((?:[^'\\\\]|\\\\.)*)'/", $call, $texts);
                array_push($used, ...array_filter(array_map(stripslashes(...), $texts[1]), fn (string $text) => preg_match('/^[A-Z]/', $text)));
            }
        }
    }

    expect(count($used))->toBeGreaterThan(40)
        ->and(array_values(array_diff($used, array_keys($french))))->toBe([])
        ->and($rules)->toHaveKeys(['required', 'enum', 'timezone', 'max.string', 'min.array']);
});
