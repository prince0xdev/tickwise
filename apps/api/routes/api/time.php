<?php

use App\Http\Controllers\Api\V1\HeartbeatController;
use App\Http\Controllers\Api\V1\ProjectController;
use App\Http\Controllers\Api\V1\StatisticsController;
use Illuminate\Support\Facades\Route;

Route::controller(HeartbeatController::class)->group(function () {
    Route::post('heartbeats', 'store')->name('postHeartbeats');
    Route::get('heartbeats', 'index')->name('getHeartbeats');
    Route::delete('heartbeats', 'destroy')->name('deleteHeartbeats');
    Route::post('heartbeats/batch', 'storeBatch')->name('postHeartbeatsBatch');
});

Route::controller(StatisticsController::class)->group(function () {
    Route::get('stats/today', 'today')->name('getStatsToday');
    Route::get('stats/summary', 'summary')->name('getStatsSummary');
    Route::get('stats/timeline', 'timeline')->name('getStatsTimeline');
    Route::get('stats/breakdown', 'breakdown')->name('getStatsBreakdown');
    Route::get('stats/durations', 'durations')->name('getStatsDurations');
});

Route::controller(ProjectController::class)->group(function () {
    Route::get('projects', 'index')->name('getProjects');
    Route::get('projects/{project}', 'show')->name('getProjectsByProjectId');
    Route::patch('projects/{project}', 'update')->name('patchProjectsByProjectId');
    Route::post('projects/{project}/merge', 'merge')->name('postProjectsByProjectIdMerge');
    Route::get('projects/{project}/branches', 'branches')->name('getProjectsByProjectIdBranches');
    Route::get('projects/{project}/files', 'files')->name('getProjectsByProjectIdFiles');
});
