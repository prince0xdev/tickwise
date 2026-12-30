<?php

use App\Http\Controllers\Api\V1\OauthAppController;
use App\Http\Controllers\Api\V1\OauthAuthorizationController;
use App\Http\Controllers\Api\V1\OauthGrantController;
use App\Http\Controllers\Api\V1\OauthTokenController;
use App\Http\Controllers\Api\V1\WebhookController;
use App\Http\Controllers\Api\V1\WebhookDeliveryController;
use Illuminate\Support\Facades\Route;

Route::controller(WebhookController::class)->group(function () {
    Route::get('webhooks', 'index')->name('getWebhooks')->middleware('access:webhooks:write');
    Route::post('webhooks', 'store')->name('postWebhooks')->middleware('access:webhooks:write');
    Route::patch('webhooks/{webhook}', 'update')->name('patchWebhooksByWebhookId')->middleware('access:webhooks:write');
    Route::delete('webhooks/{webhook}', 'destroy')->name('deleteWebhooksByWebhookId')->middleware('access:webhooks:write');
    Route::post('webhooks/{webhook}/test', 'test')->name('postWebhooksByWebhookIdTest')->middleware('access:webhooks:write');
});

Route::controller(WebhookDeliveryController::class)->group(function () {
    Route::get('webhooks/{webhook}/deliveries', 'index')->name('getWebhooksByWebhookIdDeliveries')->middleware('access:webhooks:write');
    Route::post('webhooks/{webhook}/deliveries/{delivery}/retry', 'retry')->name('postWebhooksByWebhookIdDeliveriesByDeliveryIdRetry')->middleware('access:webhooks:write');
});

Route::controller(OauthAppController::class)->group(function () {
    Route::get('oauth/apps', 'index')->name('getOauthApps')->middleware('access:session');
    Route::post('oauth/apps', 'store')->name('postOauthApps')->middleware('access:session');
    Route::patch('oauth/apps/{app}', 'update')->name('patchOauthAppsByAppId')->middleware('access:session');
    Route::delete('oauth/apps/{app}', 'destroy')->name('deleteOauthAppsByAppId')->middleware('access:session');
    Route::post('oauth/apps/{app}/secret', 'renewSecret')->name('postOauthAppsByAppIdSecret')->middleware('access:session');
});

Route::controller(OauthGrantController::class)->group(function () {
    Route::get('oauth/grants', 'index')->name('getOauthGrants')->middleware('access:session');
    Route::delete('oauth/grants/{grant}', 'destroy')->name('deleteOauthGrantsByGrantId')->middleware('access:session');
});

Route::controller(OauthAuthorizationController::class)->group(function () {
    Route::get('oauth/authorize', 'redirect')->name('getOauthAuthorize');
    Route::get('oauth/requests/{request}', 'show')->name('getOauthRequestsByRequestId')->middleware('access:session');
    Route::post('oauth/requests/{request}', 'answer')->name('postOauthRequestsByRequestId')->middleware('access:session');
});

Route::controller(OauthTokenController::class)->group(function () {
    Route::post('oauth/token', 'store')->name('postOauthToken');
    Route::post('oauth/revoke', 'revoke')->name('postOauthRevoke');
});
