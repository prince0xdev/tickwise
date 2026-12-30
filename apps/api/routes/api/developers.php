<?php

use App\Http\Controllers\Api\V1\OauthAppController;
use App\Http\Controllers\Api\V1\OauthAuthorizationController;
use App\Http\Controllers\Api\V1\OauthGrantController;
use App\Http\Controllers\Api\V1\OauthTokenController;
use App\Http\Controllers\Api\V1\WebhookController;
use App\Http\Controllers\Api\V1\WebhookDeliveryController;
use Illuminate\Support\Facades\Route;

Route::controller(WebhookController::class)->group(function () {
    Route::get('webhooks', 'index')->name('getWebhooks');
    Route::post('webhooks', 'store')->name('postWebhooks');
    Route::patch('webhooks/{webhook}', 'update')->name('patchWebhooksByWebhookId');
    Route::delete('webhooks/{webhook}', 'destroy')->name('deleteWebhooksByWebhookId');
    Route::post('webhooks/{webhook}/test', 'test')->name('postWebhooksByWebhookIdTest');
});

Route::controller(WebhookDeliveryController::class)->group(function () {
    Route::get('webhooks/{webhook}/deliveries', 'index')->name('getWebhooksByWebhookIdDeliveries');
    Route::post('webhooks/{webhook}/deliveries/{delivery}/retry', 'retry')->name('postWebhooksByWebhookIdDeliveriesByDeliveryIdRetry');
});

Route::controller(OauthAppController::class)->group(function () {
    Route::get('oauth/apps', 'index')->name('getOauthApps');
    Route::post('oauth/apps', 'store')->name('postOauthApps');
    Route::patch('oauth/apps/{app}', 'update')->name('patchOauthAppsByAppId');
    Route::delete('oauth/apps/{app}', 'destroy')->name('deleteOauthAppsByAppId');
    Route::post('oauth/apps/{app}/secret', 'renewSecret')->name('postOauthAppsByAppIdSecret');
});

Route::controller(OauthGrantController::class)->group(function () {
    Route::get('oauth/grants', 'index')->name('getOauthGrants');
    Route::delete('oauth/grants/{grant}', 'destroy')->name('deleteOauthGrantsByGrantId');
});

Route::controller(OauthAuthorizationController::class)->group(function () {
    Route::get('oauth/authorize', 'redirect')->name('getOauthAuthorize');
    Route::get('oauth/requests/{request}', 'show')->name('getOauthRequestsByRequestId');
    Route::post('oauth/requests/{request}', 'answer')->name('postOauthRequestsByRequestId');
});

Route::controller(OauthTokenController::class)->group(function () {
    Route::post('oauth/token', 'store')->name('postOauthToken');
    Route::post('oauth/revoke', 'revoke')->name('postOauthRevoke');
});
