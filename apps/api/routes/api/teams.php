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
    Route::get('teams', 'index')->name('getTeams')->middleware('access:teams:read');
    Route::post('teams', 'store')->name('postTeams')->middleware('access:teams:write');
    Route::get('teams/{team}', 'show')->name('getTeamsByTeamId')->middleware('access:teams:read');
    Route::patch('teams/{team}', 'update')->name('patchTeamsByTeamId')->middleware('access:teams:write');
    Route::delete('teams/{team}', 'destroy')->name('deleteTeamsByTeamId')->middleware('access:teams:write');
    Route::post('teams/join', 'join')->name('postTeamsJoin')->middleware('access:session');
});

Route::controller(TeamMemberController::class)->group(function () {
    Route::get('teams/{team}/members', 'index')->name('getTeamsByTeamIdMembers')->middleware('access:teams:read');
    Route::patch('teams/{team}/members/{user}', 'update')->name('patchTeamsByTeamIdMembersByUserId')->middleware('access:teams:write');
    Route::delete('teams/{team}/members/{user}', 'destroy')->name('deleteTeamsByTeamIdMembersByUserId')->middleware('access:teams:write');
});

Route::controller(TeamInvitationController::class)->group(function () {
    Route::get('teams/{team}/invitations', 'index')->name('getTeamsByTeamIdInvitations')->middleware('access:teams:write');
    Route::post('teams/{team}/invitations', 'store')->name('postTeamsByTeamIdInvitations')->middleware('access:teams:write');
    Route::delete('teams/{team}/invitations/{invitation}', 'destroy')->name('deleteTeamsByTeamIdInvitationsByInvitationId')->middleware('access:teams:write');
});

Route::controller(SharingConsentController::class)->group(function () {
    Route::get('teams/{team}/consent', 'show')->name('getTeamsByTeamIdConsent')->middleware('access:session');
    Route::put('teams/{team}/consent', 'update')->name('putTeamsByTeamIdConsent')->middleware('access:session');
    Route::delete('teams/{team}/consent', 'destroy')->name('deleteTeamsByTeamIdConsent')->middleware('access:session');
});

Route::controller(TeamDashboardController::class)->group(function () {
    Route::get('teams/{team}/dashboards', 'index')->name('getTeamsByTeamIdDashboards')->middleware('access:teams:read');
    Route::post('teams/{team}/dashboards', 'store')->name('postTeamsByTeamIdDashboards')->middleware('access:teams:write');
    Route::put('teams/{team}/dashboards/{dashboard}', 'update')->name('putTeamsByTeamIdDashboardsByDashboardId')->middleware('access:teams:write');
    Route::delete('teams/{team}/dashboards/{dashboard}', 'destroy')->name('deleteTeamsByTeamIdDashboardsByDashboardId')->middleware('access:teams:write');
    Route::get('teams/{team}/dashboards/{dashboard}/stats', 'statistics')->name('getTeamsByTeamIdDashboardsByDashboardIdStats')->middleware('access:teams:read');
});

Route::controller(TeamAiController::class)->group(function () {
    Route::get('teams/{team}/ai/costs', 'costs')->name('getTeamsByTeamIdAiCosts')->middleware('access:teams:read');
    Route::get('teams/{team}/ai/budget', 'showBudget')->name('getTeamsByTeamIdAiBudget')->middleware('access:teams:read');
    Route::put('teams/{team}/ai/budget', 'updateBudget')->name('putTeamsByTeamIdAiBudget')->middleware('access:teams:write');
});

Route::controller(TeamExportController::class)->group(function () {
    Route::post('teams/{team}/exports', 'store')->name('postTeamsByTeamIdExports')->middleware('access:teams:write');
});
