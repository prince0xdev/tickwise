<?php

use App\Http\Controllers\Api\V1\HeartbeatController;
use App\Http\Controllers\Api\V1\ProjectController;
use App\Http\Controllers\Api\V1\StatisticsController;
use Illuminate\Support\Facades\Route;

Route::controller(HeartbeatController::class)->group(function () {
    Route::post('heartbeats', 'store')->name('postHeartbeats')->middleware('access:heartbeats:write');
    Route::get('heartbeats', 'index')->name('getHeartbeats')->middleware('access:heartbeats:read');
    Route::delete('heartbeats', 'destroy')->name('deleteHeartbeats')->middleware('access:session');
    Route::post('heartbeats/batch', 'storeBatch')->name('postHeartbeatsBatch')->middleware('access:heartbeats:write');
});

Route::controller(StatisticsController::class)->group(function () {
    Route::get('stats/today', 'today')->name('getStatsToday')->middleware('access:stats:read');
    Route::get('stats/summary', 'summary')->name('getStatsSummary')->middleware('access:stats:read');
    Route::get('stats/timeline', 'timeline')->name('getStatsTimeline')->middleware('access:stats:read');
    Route::get('stats/breakdown', 'breakdown')->name('getStatsBreakdown')->middleware('access:stats:read');
    Route::get('stats/durations', 'durations')->name('getStatsDurations')->middleware('access:stats:read');
});

Route::controller(ProjectController::class)->group(function () {
    Route::get('projects', 'index')->name('getProjects')->middleware('access:projects:read');
    Route::get('projects/{project}', 'show')->name('getProjectsByProjectId')->middleware('access:projects:read');
    Route::patch('projects/{project}', 'update')->name('patchProjectsByProjectId')->middleware('access:projects:write');
    Route::post('projects/{project}/merge', 'merge')->name('postProjectsByProjectIdMerge')->middleware(['access:projects:write', 'idempotent']);
    Route::get('projects/{project}/branches', 'branches')->name('getProjectsByProjectIdBranches')->middleware('access:projects:read');
    Route::get('projects/{project}/files', 'files')->name('getProjectsByProjectIdFiles')->middleware('access:projects:read');
});
