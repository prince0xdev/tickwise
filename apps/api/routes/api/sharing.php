<?php

use App\Http\Controllers\Api\V1\EmbedController;
use App\Http\Controllers\Api\V1\LeaderboardController;
use App\Http\Controllers\Api\V1\PublicLeaderboardController;
use App\Http\Controllers\Api\V1\PublicPageController;
use App\Http\Controllers\Api\V1\PublicProfileController;
use App\Http\Controllers\Api\V1\ReportController;
use Illuminate\Support\Facades\Route;

Route::controller(ReportController::class)->group(function () {
    Route::get('reports/settings', 'showSettings')->name('getReportsSettings');
    Route::patch('reports/settings', 'updateSettings')->name('patchReportsSettings');
    Route::post('reports/preview', 'preview')->name('postReportsPreview');
    Route::post('reports/unsubscribe', 'unsubscribe')->name('postReportsUnsubscribe');
});

Route::controller(PublicProfileController::class)->group(function () {
    Route::get('me/public-profile', 'show')->name('getMePublicProfile');
    Route::patch('me/public-profile', 'update')->name('patchMePublicProfile');
});

Route::controller(EmbedController::class)->group(function () {
    Route::get('embeds', 'index')->name('getEmbeds');
    Route::post('embeds', 'store')->name('postEmbeds');
    Route::delete('embeds/{embed}', 'destroy')->name('deleteEmbedsByEmbedId');
});

Route::controller(PublicPageController::class)->group(function () {
    Route::get('public/users/{username}', 'profile')->name('getPublicUsersByUsername');
    Route::get('public/embeds/{token}.svg', 'embed')->name('getPublicEmbedsTokenSvg');
});

Route::controller(PublicLeaderboardController::class)->group(function () {
    Route::get('leaderboards/public', 'index')->name('getLeaderboardsPublic');
    Route::get('leaderboards/public/participation', 'showParticipation')->name('getLeaderboardsPublicParticipation');
    Route::put('leaderboards/public/participation', 'updateParticipation')->name('putLeaderboardsPublicParticipation');
});

Route::controller(LeaderboardController::class)->group(function () {
    Route::get('leaderboards', 'index')->name('getLeaderboards');
    Route::post('leaderboards', 'store')->name('postLeaderboards');
    Route::delete('leaderboards/{leaderboard}', 'destroy')->name('deleteLeaderboardsByLeaderboardId');
    Route::get('leaderboards/{leaderboard}/ranking', 'ranking')->name('getLeaderboardsByLeaderboardIdRanking');
    Route::post('leaderboards/{leaderboard}/invitations', 'invite')->name('postLeaderboardsByLeaderboardIdInvitations');
    Route::post('leaderboards/join', 'join')->name('postLeaderboardsJoin');
    Route::delete('leaderboards/{leaderboard}/members/me', 'leave')->name('deleteLeaderboardsByLeaderboardIdMembersMe');
});
