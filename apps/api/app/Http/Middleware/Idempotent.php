<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Symfony\Component\HttpFoundation\Response;

/**
 * The same Idempotency-Key gives the same answer for 24 hours, without creating anything twice.
 */
class Idempotent
{
    public function handle(Request $request, Closure $next): Response
    {
        $given = $request->header('Idempotency-Key');
        if ($given === null || $given === '') {
            return $next($request);
        }
        if (strlen($given) > 255) {
            throw ApiException::invalid(__('The Idempotency-Key header is too long.'));
        }

        $key = 'idempotency:'.hash('sha256', implode('|', [$request->user()->id, $request->method(), $request->path(), $given]));
        $body = hash('sha256', $request->getContent());

        return Cache::lock("{$key}:lock", 30)->block(10, function () use ($request, $next, $key, $body): Response {
            $known = Cache::get($key);
            if ($known !== null) {
                // Encrypted: the answer can hold a secret shown only once.
                $answer = Crypt::decrypt($known);
                if ($answer['body'] !== $body) {
                    throw ApiException::invalid(__('This Idempotency-Key was already used for another request.'), 'idempotency_key_reused');
                }

                return response($answer['content'], $answer['status'], ['Content-Type' => 'application/json']);
            }

            $response = $next($request);
            if ($response->isSuccessful()) {
                Cache::put($key, Crypt::encrypt(['body' => $body, 'status' => $response->getStatusCode(), 'content' => $response->getContent()]), now()->addDay());
            }

            return $response;
        });
    }
}
