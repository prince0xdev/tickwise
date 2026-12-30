<?php

use App\Http\Controllers\Api\V1\IntegrationController;
use App\Http\Controllers\Api\V1\ProjectRepositoryController;
use App\Http\Controllers\Api\V1\ProviderHookController;
use Illuminate\Support\Facades\Route;

Route::controller(IntegrationController::class)->group(function () {
    Route::get('integrations', 'index')->name('getIntegrations')->middleware('access:session');
    Route::post('integrations/{provider}/connect', 'connect')->name('postIntegrationsByProviderConnect')->middleware('access:session');
    Route::get('integrations/{provider}/callback', 'callback')->name('getIntegrationsByProviderCallback');
    Route::patch('integrations/{integration}', 'update')->name('patchIntegrationsByIntegrationId')->middleware('access:integrations:write');
    Route::delete('integrations/{integration}', 'destroy')->name('deleteIntegrationsByIntegrationId')->middleware('access:integrations:write');
    Route::get('integrations/{integration}/repositories', 'repositories')->name('getIntegrationsByIntegrationIdRepositories')->middleware('access:integrations:write');
});

Route::controller(ProjectRepositoryController::class)->group(function () {
    Route::put('projects/{project}/repository', 'update')->name('putProjectsByProjectIdRepository')->middleware('access:projects:write');
    Route::delete('projects/{project}/repository', 'destroy')->name('deleteProjectsByProjectIdRepository')->middleware('access:projects:write');
    Route::get('projects/{project}/commits', 'commits')->name('getProjectsByProjectIdCommits')->middleware('access:projects:read');
    Route::get('projects/{project}/pull-requests', 'pullRequests')->name('getProjectsByProjectIdPullRequests')->middleware('access:projects:read');
});

Route::controller(ProviderHookController::class)->group(function () {
    Route::post('hooks/github', 'github')->name('postHooksGithub');
    Route::post('hooks/gitlab', 'gitlab')->name('postHooksGitlab');
});
