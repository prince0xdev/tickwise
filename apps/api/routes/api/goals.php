<?php

use App\Http\Controllers\Api\V1\BackgroundJobController;
use App\Http\Controllers\Api\V1\ExportController;
use App\Http\Controllers\Api\V1\GoalController;
use App\Http\Controllers\Api\V1\ImportController;
use Illuminate\Support\Facades\Route;

Route::controller(GoalController::class)->group(function () {
    Route::get('goals', 'index')->name('getGoals');
    Route::post('goals', 'store')->name('postGoals');
    Route::get('goals/{goal}', 'show')->name('getGoalsByGoalId');
    Route::patch('goals/{goal}', 'update')->name('patchGoalsByGoalId');
    Route::delete('goals/{goal}', 'destroy')->name('deleteGoalsByGoalId');
    Route::get('goals/{goal}/progress', 'progress')->name('getGoalsByGoalIdProgress');
});

Route::controller(ImportController::class)->group(function () {
    Route::post('imports/wakatime', 'wakatime')->name('postImportsWakatime');
});

Route::controller(ExportController::class)->group(function () {
    Route::get('exports', 'index')->name('getExports');
    Route::post('exports', 'store')->name('postExports');
    Route::get('exports/{export}', 'show')->name('getExportsByExportId');
});

Route::controller(BackgroundJobController::class)->group(function () {
    Route::get('jobs/{job}', 'show')->name('getJobsByJobId');
    Route::post('jobs/{job}/cancel', 'cancel')->name('postJobsByJobIdCancel');
});
