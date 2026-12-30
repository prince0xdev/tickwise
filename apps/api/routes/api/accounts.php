<?php

use App\Http\Controllers\Api\V1\AccountController;
use App\Http\Controllers\Api\V1\ApiKeyController;
use App\Http\Controllers\Api\V1\DeviceAuthorizationController;
use App\Http\Controllers\Api\V1\EmailVerificationController;
use App\Http\Controllers\Api\V1\GithubSignInController;
use App\Http\Controllers\Api\V1\MachineController;
use App\Http\Controllers\Api\V1\PasswordController;
use App\Http\Controllers\Api\V1\PrivacyController;
use App\Http\Controllers\Api\V1\RegistrationController;
use App\Http\Controllers\Api\V1\SessionController;
use App\Http\Controllers\Api\V1\SettingsController;
use Illuminate\Support\Facades\Route;

Route::controller(RegistrationController::class)->group(function () {
    Route::post('auth/register', 'store')->name('postAuthRegister');
});

Route::controller(SessionController::class)->group(function () {
    Route::post('auth/login', 'store')->name('postAuthLogin')->middleware('throttle:sign-in');
    Route::post('auth/logout', 'destroy')->name('postAuthLogout')->middleware('access:session');
});

Route::controller(PasswordController::class)->group(function () {
    Route::post('auth/password/forgot', 'forgot')->name('postAuthPasswordForgot')->middleware('throttle:password-link');
    Route::post('auth/password/reset', 'reset')->name('postAuthPasswordReset');
});

Route::controller(EmailVerificationController::class)->group(function () {
    Route::post('auth/email/verify', 'store')->name('postAuthEmailVerify');
});

Route::controller(GithubSignInController::class)->group(function () {
    Route::get('auth/github/redirect', 'redirect')->name('getAuthGithubRedirect');
    Route::get('auth/github/callback', 'callback')->name('getAuthGithubCallback');
});

Route::controller(DeviceAuthorizationController::class)->group(function () {
    Route::post('auth/device', 'store')->name('postAuthDevice');
    Route::post('auth/device/approve', 'approve')->name('postAuthDeviceApprove')->middleware(['access:session', 'throttle:device-approval']);
    Route::post('auth/device/token', 'token')->name('postAuthDeviceToken');
});

Route::controller(AccountController::class)->group(function () {
    Route::get('me', 'show')->name('getMe')->middleware('access:account:read');
    Route::patch('me', 'update')->name('patchMe')->middleware('access:account:write');
    Route::delete('me', 'destroy')->name('deleteMe')->middleware('access:session');
});

Route::controller(SettingsController::class)->group(function () {
    Route::get('me/settings', 'show')->name('getMeSettings')->middleware('access:account:read');
    Route::patch('me/settings', 'update')->name('patchMeSettings')->middleware('access:account:write');
});

Route::controller(PrivacyController::class)->group(function () {
    Route::get('me/privacy', 'show')->name('getMePrivacy')->middleware('access:account:read');
    Route::patch('me/privacy', 'update')->name('patchMePrivacy')->middleware('access:account:write');
});

Route::controller(ApiKeyController::class)->group(function () {
    Route::get('api-keys', 'index')->name('getApiKeys')->middleware('access:session');
    Route::post('api-keys', 'store')->name('postApiKeys')->middleware(['access:session', 'idempotent']);
    Route::delete('api-keys/{apiKey}', 'destroy')->name('deleteApiKeysByApiKeyId')->middleware('access:session');
});

Route::controller(MachineController::class)->group(function () {
    Route::get('machines', 'index')->name('getMachines')->middleware('access:account:read');
    Route::patch('machines/{machine}', 'update')->name('patchMachinesByMachineId')->middleware('access:account:write');
    Route::delete('machines/{machine}', 'destroy')->name('deleteMachinesByMachineId')->middleware('access:account:write');
});
