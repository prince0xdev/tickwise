<?php

namespace App\Services;

use App\Exceptions\ApiException;
use Illuminate\Support\Collection;

/**
 * Where a short list resumes. Heartbeats, which are many, have their own cursor.
 */
readonly class ListPage
{
    public function __construct(public int $offset, public int $limit) {}

    /**
     * @param  string|null  $cursor  What the page before gave
     */
    public static function at(?string $cursor, int $limit): self
    {
        if ($cursor === null) {
            return new self(0, $limit);
        }
        if (! preg_match('/^offset:(\d{1,9})$/', (string) base64_decode($cursor, true), $match)) {
            throw ApiException::invalid(__('This cursor is not valid.'));
        }

        return new self((int) $match[1], $limit);
    }

    /**
     * Cuts a list of which one more item than the page was read, or the whole list.
     *
     * @template TValue
     *
     * @param  Collection<int, TValue>  $items  From the offset on
     * @return array{Collection<int, TValue>, string|null}
     */
    public function cut(Collection $items): array
    {
        $next = $items->count() > $this->limit ? base64_encode('offset:'.($this->offset + $this->limit)) : null;

        return [$items->take($this->limit)->values(), $next];
    }
}
