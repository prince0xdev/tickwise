<?php

namespace App\Http\Responses;

use App\Exceptions\ApiException;
use App\Http\Middleware\PrepareRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Every error of the API, in the Problem Details format (RFC 9457) of the contract.
 */
class Problem
{
    /**
     * @param  list<array{field: string, message: string, code: string}>  $errors
     * @param  array<string, string>  $headers
     */
    public static function make(Request $request, int $status, string $code, string $detail, array $errors = [], array $headers = []): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => self::title($status),
            'status' => $status,
            'detail' => $detail,
            'code' => $code,
            'request_id' => $request->attributes->get(PrepareRequest::REQUEST_ID) ?? (string) Str::uuid(),
            ...($errors === [] ? [] : ['errors' => $errors]),
        ], $status, [...$headers, 'Content-Type' => 'application/problem+json']);
    }

    public static function fromException(Request $request, Throwable $exception): JsonResponse
    {
        if ($exception instanceof ApiException) {
            return self::make($request, $exception->status, $exception->problem, $exception->getMessage(), headers: $exception->headers);
        }
        if ($exception instanceof ValidationException) {
            $errors = self::errors($exception);

            return self::make($request, 422, 'validation_failed', $errors[0]['message'] ?? __('Invalid data.'), $errors);
        }
        if ($exception instanceof HttpExceptionInterface) {
            $status = $exception->getStatusCode();
            [$code, $detail] = match ($status) {
                404 => ['not_found', __('Not found.')],
                405 => ['method_not_allowed', __('Method not allowed.')],
                413 => ['too_large', __('The request is too large.')],
                429 => ['too_many_requests', __('Too many requests. Try again a little later.')],
                default => ['http_error', self::title($status)],
            };

            return self::make($request, $status, $code, $detail, headers: array_map(strval(...), $exception->getHeaders()));
        }

        // The cause goes to the log, never to the answer.
        return self::make($request, 500, 'internal', __('Something went wrong on the server.'));
    }

    /**
     * @return list<array{field: string, message: string, code: string}>
     */
    private static function errors(ValidationException $exception): array
    {
        $errors = [];
        $failed = $exception->validator->failed();
        foreach ($exception->errors() as $field => $messages) {
            $rules = array_keys($failed[$field] ?? []);
            foreach ($messages as $index => $message) {
                $errors[] = ['field' => (string) $field, 'message' => $message, 'code' => Str::snake(class_basename($rules[$index] ?? 'invalid'))];
            }
        }

        return $errors;
    }

    private static function title(int $status): string
    {
        return match ($status) {
            401 => __('Not signed in'),
            403 => __('Not allowed'),
            404 => __('Not found'),
            409 => __('Conflict'),
            422 => __('Invalid data'),
            428 => __('Waiting for approval'),
            429 => __('Too many requests'),
            501 => __('Not written yet'),
            default => $status >= 500 ? __('Server error') : __('Request refused'),
        };
    }
}
