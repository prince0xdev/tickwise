<?php

use App\Http\Controllers\Api\V1\SystemController;
use Illuminate\Support\Facades\Route;

Route::controller(SystemController::class)->group(function () {
    Route::get('health', 'health')->name('getHealth')->withoutMiddleware('throttle:api');
    Route::get('meta', 'meta')->name('getMeta');
    Route::get('languages', 'languages')->name('getLanguages');
});
