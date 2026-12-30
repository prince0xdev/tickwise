<?php

use App\Http\Controllers\Api\WakaTime\HeartbeatController;
use App\Http\Controllers\Api\WakaTime\StatisticsController;
use Illuminate\Support\Facades\Route;

Route::controller(HeartbeatController::class)->group(function () {
    Route::post('heartbeats', 'store')->name('postWakatimeUsersCurrentHeartbeats');
    Route::post('heartbeats.bulk', 'storeBulk')->name('postWakatimeUsersCurrentHeartbeatsBulk');
});

Route::controller(StatisticsController::class)->group(function () {
    Route::get('statusbar/today', 'today')->name('getWakatimeUsersCurrentStatusbarToday');
    Route::get('status_bar/today', 'today')->name('getWakatimeUsersCurrentStatusBarToday');
    Route::get('summaries', 'summaries')->name('getWakatimeUsersCurrentSummaries');
    Route::get('stats/{range}', 'range')->name('getWakatimeUsersCurrentStatsByRange');
    Route::get('projects', 'projects')->name('getWakatimeUsersCurrentProjects');
    Route::get('all_time_since_today', 'allTime')->name('getWakatimeUsersCurrentAllTimeSinceToday');
});
