<?php

use App\Http\Controllers\Api\WakaTime\HeartbeatController;
use App\Http\Controllers\Api\WakaTime\StatisticsController;
use Illuminate\Support\Facades\Route;

Route::controller(HeartbeatController::class)->group(function () {
    Route::post('heartbeats', 'store')->name('postWakatimeUsersCurrentHeartbeats')->middleware('access:wakatime,heartbeats:write');
    Route::post('heartbeats.bulk', 'storeBulk')->name('postWakatimeUsersCurrentHeartbeatsBulk')->middleware('access:wakatime,heartbeats:write');
});

Route::controller(StatisticsController::class)->group(function () {
    Route::get('statusbar/today', 'today')->name('getWakatimeUsersCurrentStatusbarToday')->middleware('access:wakatime,stats:read');
    Route::get('status_bar/today', 'today')->name('getWakatimeUsersCurrentStatusBarToday')->middleware('access:wakatime,stats:read');
    Route::get('summaries', 'summaries')->name('getWakatimeUsersCurrentSummaries')->middleware('access:wakatime,stats:read');
    Route::get('stats/{range}', 'range')->name('getWakatimeUsersCurrentStatsByRange')->middleware('access:wakatime,stats:read');
    Route::get('projects', 'projects')->name('getWakatimeUsersCurrentProjects')->middleware('access:wakatime,projects:read');
    Route::get('all_time_since_today', 'allTime')->name('getWakatimeUsersCurrentAllTimeSinceToday')->middleware('access:wakatime,stats:read');
});
