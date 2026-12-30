<?php

use App\Http\Controllers\Api\V1\AssistantProviderController;
use App\Http\Controllers\Api\V1\ConversationController;
use App\Http\Controllers\Api\V1\DailySummaryController;
use App\Http\Controllers\Api\V1\MessageController;
use Illuminate\Support\Facades\Route;

Route::controller(AssistantProviderController::class)->group(function () {
    Route::get('assistant/provider', 'show')->name('getAssistantProvider')->middleware('access:session');
    Route::put('assistant/provider', 'update')->name('putAssistantProvider')->middleware('access:session');
    Route::delete('assistant/provider', 'destroy')->name('deleteAssistantProvider')->middleware('access:session');
});

Route::controller(ConversationController::class)->group(function () {
    Route::get('assistant/conversations', 'index')->name('getAssistantConversations')->middleware('access:session');
    Route::post('assistant/conversations', 'store')->name('postAssistantConversations')->middleware('access:session');
    Route::get('assistant/conversations/{conversation}', 'show')->name('getAssistantConversationsByConversationId')->middleware('access:session');
    Route::delete('assistant/conversations/{conversation}', 'destroy')->name('deleteAssistantConversationsByConversationId')->middleware('access:session');
});

Route::controller(MessageController::class)->group(function () {
    Route::post('assistant/conversations/{conversation}/messages', 'store')->name('postAssistantConversationsByConversationIdMessages')->middleware('access:session');
});

Route::controller(DailySummaryController::class)->group(function () {
    Route::post('assistant/daily-summary', 'store')->name('postAssistantDailySummary')->middleware('access:session');
});
