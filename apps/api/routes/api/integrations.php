<?php

use App\Http\Controllers\Api\V1\IntegrationController;
use App\Http\Controllers\Api\V1\ProjectRepositoryController;
use App\Http\Controllers\Api\V1\ProviderHookController;
use Illuminate\Support\Facades\Route;

Route::controller(IntegrationController::class)->group(function () {
    Route::get('integrations', 'index')->name('getIntegrations');
    Route::post('integrations/{provider}/connect', 'connect')->name('postIntegrationsByProviderConnect');
    Route::get('integrations/{provider}/callback', 'callback')->name('getIntegrationsByProviderCallback');
    Route::patch('integrations/{integration}', 'update')->name('patchIntegrationsByIntegrationId');
    Route::delete('integrations/{integration}', 'destroy')->name('deleteIntegrationsByIntegrationId');
    Route::get('integrations/{integration}/repositories', 'repositories')->name('getIntegrationsByIntegrationIdRepositories');
});

Route::controller(ProjectRepositoryController::class)->group(function () {
    Route::put('projects/{project}/repository', 'update')->name('putProjectsByProjectIdRepository');
    Route::delete('projects/{project}/repository', 'destroy')->name('deleteProjectsByProjectIdRepository');
    Route::get('projects/{project}/commits', 'commits')->name('getProjectsByProjectIdCommits');
    Route::get('projects/{project}/pull-requests', 'pullRequests')->name('getProjectsByProjectIdPullRequests');
});

Route::controller(ProviderHookController::class)->group(function () {
    Route::post('hooks/github', 'github')->name('postHooksGithub');
    Route::post('hooks/gitlab', 'gitlab')->name('postHooksGitlab');
});
