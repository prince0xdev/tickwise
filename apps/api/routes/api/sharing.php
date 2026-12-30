<?php

use App\Http\Controllers\Api\V1\EmbedController;
use App\Http\Controllers\Api\V1\LeaderboardController;
use App\Http\Controllers\Api\V1\PublicLeaderboardController;
use App\Http\Controllers\Api\V1\PublicPageController;
use App\Http\Controllers\Api\V1\PublicProfileController;
use App\Http\Controllers\Api\V1\ReportController;
use Illuminate\Support\Facades\Route;

Route::controller(ReportController::class)->group(function () {
    Route::get('reports/settings', 'showSettings')->name('getReportsSettings')->middleware('access:account:read');
    Route::patch('reports/settings', 'updateSettings')->name('patchReportsSettings')->middleware('access:account:write');
    Route::post('reports/preview', 'preview')->name('postReportsPreview')->middleware('access:account:read');
    Route::post('reports/unsubscribe', 'unsubscribe')->name('postReportsUnsubscribe');
});

Route::controller(PublicProfileController::class)->group(function () {
    Route::get('me/public-profile', 'show')->name('getMePublicProfile')->middleware('access:account:read');
    Route::patch('me/public-profile', 'update')->name('patchMePublicProfile')->middleware('access:sharing:write');
});

Route::controller(EmbedController::class)->group(function () {
    Route::get('embeds', 'index')->name('getEmbeds')->middleware('access:sharing:write');
    Route::post('embeds', 'store')->name('postEmbeds')->middleware('access:sharing:write');
    Route::delete('embeds/{embed}', 'destroy')->name('deleteEmbedsByEmbedId')->middleware('access:sharing:write');
});

Route::controller(PublicPageController::class)->group(function () {
    Route::get('public/users/{username}', 'profile')->name('getPublicUsersByUsername');
    Route::get('public/embeds/{token}.svg', 'embed')->name('getPublicEmbedsTokenSvg');
});

Route::controller(PublicLeaderboardController::class)->group(function () {
    Route::get('leaderboards/public', 'index')->name('getLeaderboardsPublic');
    Route::get('leaderboards/public/participation', 'showParticipation')->name('getLeaderboardsPublicParticipation');
    Route::put('leaderboards/public/participation', 'updateParticipation')->name('putLeaderboardsPublicParticipation')->middleware('access:sharing:write');
});

Route::controller(LeaderboardController::class)->group(function () {
    Route::get('leaderboards', 'index')->name('getLeaderboards')->middleware('access:account:read');
    Route::post('leaderboards', 'store')->name('postLeaderboards')->middleware('access:sharing:write');
    Route::delete('leaderboards/{leaderboard}', 'destroy')->name('deleteLeaderboardsByLeaderboardId')->middleware('access:sharing:write');
    Route::get('leaderboards/{leaderboard}/ranking', 'ranking')->name('getLeaderboardsByLeaderboardIdRanking')->middleware('access:account:read');
    Route::post('leaderboards/{leaderboard}/invitations', 'invite')->name('postLeaderboardsByLeaderboardIdInvitations')->middleware('access:sharing:write');
    Route::post('leaderboards/join', 'join')->name('postLeaderboardsJoin')->middleware('access:sharing:write');
    Route::delete('leaderboards/{leaderboard}/members/me', 'leave')->name('deleteLeaderboardsByLeaderboardIdMembersMe')->middleware('access:sharing:write');
});
