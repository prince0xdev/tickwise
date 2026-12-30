<?php

use App\Http\Controllers\Api\V1\AiSessionController;
use App\Http\Controllers\Api\V1\AiStatisticsController;
use App\Http\Controllers\Api\V1\AiUsageController;
use App\Http\Controllers\Api\V1\ModelPriceController;
use App\Http\Controllers\Api\V1\OtlpController;
use Illuminate\Support\Facades\Route;

Route::controller(AiSessionController::class)->group(function () {
    Route::put('ai/sessions', 'upsert')->name('putAiSessions');
    Route::get('ai/sessions', 'index')->name('getAiSessions');
    Route::get('ai/sessions/{session}', 'show')->name('getAiSessionsBySessionId');
});

Route::controller(AiUsageController::class)->group(function () {
    Route::post('ai/usage/batch', 'storeBatch')->name('postAiUsageBatch');
});

Route::controller(AiStatisticsController::class)->group(function () {
    Route::get('ai/summary', 'summary')->name('getAiSummary');
    Route::get('ai/costs', 'costs')->name('getAiCosts');
    Route::get('ai/attribution', 'attribution')->name('getAiAttribution');
});

Route::controller(ModelPriceController::class)->group(function () {
    Route::get('ai/model-prices', 'index')->name('getAiModelPrices');
});

Route::controller(OtlpController::class)->group(function () {
    Route::post('otlp/v1/metrics', 'metrics')->name('postOtlpV1Metrics');
    Route::post('otlp/v1/logs', 'logs')->name('postOtlpV1Logs');
});
