<?php

use App\Http\Controllers\Api\V1\AiSessionController;
use App\Http\Controllers\Api\V1\AiStatisticsController;
use App\Http\Controllers\Api\V1\AiUsageController;
use App\Http\Controllers\Api\V1\ModelPriceController;
use App\Http\Controllers\Api\V1\OtlpController;
use Illuminate\Support\Facades\Route;

Route::controller(AiSessionController::class)->group(function () {
    Route::put('ai/sessions', 'upsert')->name('putAiSessions')->middleware('access:ai:write');
    Route::get('ai/sessions', 'index')->name('getAiSessions')->middleware('access:ai:read');
    Route::get('ai/sessions/{session}', 'show')->name('getAiSessionsBySessionId')->middleware('access:ai:read');
});

Route::controller(AiUsageController::class)->group(function () {
    Route::post('ai/usage/batch', 'storeBatch')->name('postAiUsageBatch')->middleware('access:ai:write');
});

Route::controller(AiStatisticsController::class)->group(function () {
    Route::get('ai/summary', 'summary')->name('getAiSummary')->middleware('access:ai:read');
    Route::get('ai/costs', 'costs')->name('getAiCosts')->middleware('access:ai:read');
    Route::get('ai/attribution', 'attribution')->name('getAiAttribution')->middleware('access:ai:read');
});

Route::controller(ModelPriceController::class)->group(function () {
    Route::get('ai/model-prices', 'index')->name('getAiModelPrices')->middleware('access:ai:read');
});

Route::controller(OtlpController::class)->group(function () {
    Route::post('otlp/v1/metrics', 'metrics')->name('postOtlpV1Metrics')->middleware('access:ai:write');
    Route::post('otlp/v1/logs', 'logs')->name('postOtlpV1Logs')->middleware('access:ai:write');
});
