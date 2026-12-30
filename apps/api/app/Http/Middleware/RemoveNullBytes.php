<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Http\Middleware\TransformsRequest;

/**
 * PostgreSQL refuses a text that holds a null byte.
 */
class RemoveNullBytes extends TransformsRequest
{
    /**
     * @param  string  $key
     * @param  mixed  $value
     */
    protected function transform($key, $value): mixed
    {
        return is_string($value) ? str_replace("\0", '', $value) : $value;
    }
}
