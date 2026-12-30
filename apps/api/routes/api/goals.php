<?php

use App\Http\Controllers\Api\V1\BackgroundJobController;
use App\Http\Controllers\Api\V1\ExportController;
use App\Http\Controllers\Api\V1\GoalController;
use App\Http\Controllers\Api\V1\ImportController;
use Illuminate\Support\Facades\Route;

Route::controller(GoalController::class)->group(function () {
    Route::get('goals', 'index')->name('getGoals')->middleware('access:goals:read');
    Route::post('goals', 'store')->name('postGoals')->middleware('access:goals:write');
    Route::get('goals/{goal}', 'show')->name('getGoalsByGoalId')->middleware('access:goals:read');
    Route::patch('goals/{goal}', 'update')->name('patchGoalsByGoalId')->middleware('access:goals:write');
    Route::delete('goals/{goal}', 'destroy')->name('deleteGoalsByGoalId')->middleware('access:goals:write');
    Route::get('goals/{goal}/progress', 'progress')->name('getGoalsByGoalIdProgress')->middleware('access:goals:read');
});

Route::controller(ImportController::class)->group(function () {
    Route::post('imports/wakatime', 'wakatime')->name('postImportsWakatime')->middleware('access:exports:write');
});

Route::controller(ExportController::class)->group(function () {
    Route::get('exports', 'index')->name('getExports')->middleware('access:exports:write');
    Route::post('exports', 'store')->name('postExports')->middleware('access:exports:write');
    Route::get('exports/{export}', 'show')->name('getExportsByExportId')->middleware('access:exports:write');
});

Route::controller(BackgroundJobController::class)->group(function () {
    Route::get('jobs/{job}', 'show')->name('getJobsByJobId')->middleware('access:account:read');
    Route::post('jobs/{job}/cancel', 'cancel')->name('postJobsByJobIdCancel')->middleware('access:account:write');
});
