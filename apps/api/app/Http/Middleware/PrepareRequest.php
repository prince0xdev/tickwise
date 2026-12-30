<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives each request its language and an identifier, the same in the answer and in the log.
 */
class PrepareRequest
{
    public const REQUEST_ID = 'request_id';

    public function handle(Request $request, Closure $next): Response
    {
        $id = (string) Str::uuid();
        $request->attributes->set(self::REQUEST_ID, $id);
        Context::add(self::REQUEST_ID, $id);
        App::setLocale($request->getPreferredLanguage(['en', 'fr']) ?? 'en');

        return $next($request);
    }
}
