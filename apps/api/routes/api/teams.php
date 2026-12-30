<?php

use App\Http\Controllers\Api\V1\SharingConsentController;
use App\Http\Controllers\Api\V1\TeamAiController;
use App\Http\Controllers\Api\V1\TeamController;
use App\Http\Controllers\Api\V1\TeamDashboardController;
use App\Http\Controllers\Api\V1\TeamExportController;
use App\Http\Controllers\Api\V1\TeamInvitationController;
use App\Http\Controllers\Api\V1\TeamMemberController;
use Illuminate\Support\Facades\Route;

Route::controller(TeamController::class)->group(function () {
    Route::get('teams', 'index')->name('getTeams');
    Route::post('teams', 'store')->name('postTeams');
    Route::get('teams/{team}', 'show')->name('getTeamsByTeamId');
    Route::patch('teams/{team}', 'update')->name('patchTeamsByTeamId');
    Route::delete('teams/{team}', 'destroy')->name('deleteTeamsByTeamId');
    Route::post('teams/join', 'join')->name('postTeamsJoin');
});

Route::controller(TeamMemberController::class)->group(function () {
    Route::get('teams/{team}/members', 'index')->name('getTeamsByTeamIdMembers');
    Route::patch('teams/{team}/members/{user}', 'update')->name('patchTeamsByTeamIdMembersByUserId');
    Route::delete('teams/{team}/members/{user}', 'destroy')->name('deleteTeamsByTeamIdMembersByUserId');
});

Route::controller(TeamInvitationController::class)->group(function () {
    Route::get('teams/{team}/invitations', 'index')->name('getTeamsByTeamIdInvitations');
    Route::post('teams/{team}/invitations', 'store')->name('postTeamsByTeamIdInvitations');
    Route::delete('teams/{team}/invitations/{invitation}', 'destroy')->name('deleteTeamsByTeamIdInvitationsByInvitationId');
});

Route::controller(SharingConsentController::class)->group(function () {
    Route::get('teams/{team}/consent', 'show')->name('getTeamsByTeamIdConsent');
    Route::put('teams/{team}/consent', 'update')->name('putTeamsByTeamIdConsent');
    Route::delete('teams/{team}/consent', 'destroy')->name('deleteTeamsByTeamIdConsent');
});

Route::controller(TeamDashboardController::class)->group(function () {
    Route::get('teams/{team}/dashboards', 'index')->name('getTeamsByTeamIdDashboards');
    Route::post('teams/{team}/dashboards', 'store')->name('postTeamsByTeamIdDashboards');
    Route::put('teams/{team}/dashboards/{dashboard}', 'update')->name('putTeamsByTeamIdDashboardsByDashboardId');
    Route::delete('teams/{team}/dashboards/{dashboard}', 'destroy')->name('deleteTeamsByTeamIdDashboardsByDashboardId');
    Route::get('teams/{team}/dashboards/{dashboard}/stats', 'statistics')->name('getTeamsByTeamIdDashboardsByDashboardIdStats');
});

Route::controller(TeamAiController::class)->group(function () {
    Route::get('teams/{team}/ai/costs', 'costs')->name('getTeamsByTeamIdAiCosts');
    Route::get('teams/{team}/ai/budget', 'showBudget')->name('getTeamsByTeamIdAiBudget');
    Route::put('teams/{team}/ai/budget', 'updateBudget')->name('putTeamsByTeamIdAiBudget');
});

Route::controller(TeamExportController::class)->group(function () {
    Route::post('teams/{team}/exports', 'store')->name('postTeamsByTeamIdExports');
});
