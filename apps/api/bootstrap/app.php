<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\CheckAccess;
use App\Http\Middleware\Idempotent;
use App\Http\Middleware\PrepareRequest;
use App\Http\Middleware\RemoveNullBytes;
use App\Http\Responses\Problem;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [PrepareRequest::class, RemoveNullBytes::class]);
        $middleware->throttleApi();
        $middleware->alias(['access' => CheckAccess::class, 'idempotent' => Idempotent::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontReport(ApiException::class);
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->render(
            fn (Throwable $exception, Request $request) => $request->is('api/*') ? Problem::fromException($request, $exception) : null,
        );
    })->create();
