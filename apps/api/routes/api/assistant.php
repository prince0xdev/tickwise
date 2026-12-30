<?php

use App\Http\Controllers\Api\V1\AssistantProviderController;
use App\Http\Controllers\Api\V1\ConversationController;
use App\Http\Controllers\Api\V1\DailySummaryController;
use App\Http\Controllers\Api\V1\MessageController;
use Illuminate\Support\Facades\Route;

Route::controller(AssistantProviderController::class)->group(function () {
    Route::get('assistant/provider', 'show')->name('getAssistantProvider');
    Route::put('assistant/provider', 'update')->name('putAssistantProvider');
    Route::delete('assistant/provider', 'destroy')->name('deleteAssistantProvider');
});

Route::controller(ConversationController::class)->group(function () {
    Route::get('assistant/conversations', 'index')->name('getAssistantConversations');
    Route::post('assistant/conversations', 'store')->name('postAssistantConversations');
    Route::get('assistant/conversations/{conversation}', 'show')->name('getAssistantConversationsByConversationId');
    Route::delete('assistant/conversations/{conversation}', 'destroy')->name('deleteAssistantConversationsByConversationId');
});

Route::controller(MessageController::class)->group(function () {
    Route::post('assistant/conversations/{conversation}/messages', 'store')->name('postAssistantConversationsByConversationIdMessages');
});

Route::controller(DailySummaryController::class)->group(function () {
    Route::post('assistant/daily-summary', 'store')->name('postAssistantDailySummary');
});
