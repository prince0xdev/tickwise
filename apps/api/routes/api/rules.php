<?php

use App\Http\Controllers\Api\V1\CustomRuleController;
use App\Http\Controllers\Api\V1\ExternalDurationController;
use Illuminate\Support\Facades\Route;

Route::controller(CustomRuleController::class)->group(function () {
    Route::get('rules', 'index')->name('getRules');
    Route::post('rules', 'store')->name('postRules');
    Route::patch('rules/{rule}', 'update')->name('patchRulesByRuleId');
    Route::delete('rules/{rule}', 'destroy')->name('deleteRulesByRuleId');
    Route::post('rules/preview', 'preview')->name('postRulesPreview');
    Route::post('rules/apply', 'apply')->name('postRulesApply');
});

Route::controller(ExternalDurationController::class)->group(function () {
    Route::get('external-durations', 'index')->name('getExternalDurations');
    Route::post('external-durations/batch', 'storeBatch')->name('postExternalDurationsBatch');
    Route::delete('external-durations/{duration}', 'destroy')->name('deleteExternalDurationsByDurationId');
});
