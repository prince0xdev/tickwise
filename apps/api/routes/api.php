<?php

use App\Http\Controllers\Api\McpController;
use Illuminate\Support\Facades\Route;

/*
 * The routes of packages/contract/openapi.yaml, and no other. A route is named after its operationId.
 * A test compares both: change the contract first.
 */

// An identifier is a UUID. Anything else is a 404, and "leaderboards/public" is never taken for one.
foreach (['apiKey', 'machine', 'project', 'session', 'goal', 'export', 'job', 'conversation', 'integration', 'rule', 'duration', 'embed', 'leaderboard', 'team', 'user', 'invitation', 'dashboard', 'invoice', 'webhook', 'delivery', 'app', 'grant', 'request'] as $parameter) {
    Route::pattern($parameter, '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}');
}

Route::prefix('v1')->group(function () {
    require __DIR__.'/api/system.php';
    require __DIR__.'/api/accounts.php';
    require __DIR__.'/api/time.php';
    require __DIR__.'/api/ai.php';
    require __DIR__.'/api/goals.php';
    require __DIR__.'/api/assistant.php';
    require __DIR__.'/api/integrations.php';
    require __DIR__.'/api/rules.php';
    require __DIR__.'/api/sharing.php';
    require __DIR__.'/api/teams.php';
    require __DIR__.'/api/invoices.php';
    require __DIR__.'/api/developers.php';
});

Route::post('mcp', [McpController::class, 'handle'])->name('postMcp')->middleware('access:stats:read');

Route::prefix('wakatime/v1/users/current')->group(function () {
    require __DIR__.'/api/wakatime.php';
});
