<?php

use App\Http\Controllers\Api\V1\CustomRuleController;
use App\Http\Controllers\Api\V1\ExternalDurationController;
use Illuminate\Support\Facades\Route;

Route::controller(CustomRuleController::class)->group(function () {
    Route::get('rules', 'index')->name('getRules')->middleware('access:rules:write');
    Route::post('rules', 'store')->name('postRules')->middleware('access:rules:write');
    Route::patch('rules/{rule}', 'update')->name('patchRulesByRuleId')->middleware('access:rules:write');
    Route::delete('rules/{rule}', 'destroy')->name('deleteRulesByRuleId')->middleware('access:rules:write');
    Route::post('rules/preview', 'preview')->name('postRulesPreview')->middleware('access:rules:write');
    Route::post('rules/apply', 'apply')->name('postRulesApply')->middleware('access:rules:write');
});

Route::controller(ExternalDurationController::class)->group(function () {
    Route::get('external-durations', 'index')->name('getExternalDurations')->middleware('access:stats:read');
    Route::post('external-durations/batch', 'storeBatch')->name('postExternalDurationsBatch')->middleware('access:heartbeats:write');
    Route::delete('external-durations/{duration}', 'destroy')->name('deleteExternalDurationsByDurationId')->middleware('access:heartbeats:write');
});
