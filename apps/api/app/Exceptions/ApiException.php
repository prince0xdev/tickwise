<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * A refusal the contract knows, with its stable code.
 */
class ApiException extends RuntimeException
{
    /**
     * @param  array<string, string>  $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $problem,
        string $detail,
        public readonly array $headers = [],
    ) {
        parent::__construct($detail);
    }

    public static function invalid(string $detail, string $problem = 'validation_failed'): self
    {
        return new self(422, $problem, $detail);
    }

    public static function notFound(): self
    {
        return new self(404, 'not_found', __('Not found.'));
    }
}
