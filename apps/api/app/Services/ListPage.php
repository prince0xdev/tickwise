<?php

namespace App\Services;

use App\Exceptions\ApiException;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Where a short list resumes. Heartbeats, which are many, have their own cursor.
 */
readonly class ListPage
{
    public function __construct(public int $offset, public int $limit) {}

    public static function fromRequest(Request $request): self
    {
        $given = $request->validate(['cursor' => ['nullable', 'string'], 'limit' => ['nullable', 'integer', 'between:1,100']]);
        $offset = 0;
        if (isset($given['cursor'])) {
            if (! preg_match('/^offset:(\d{1,9})$/', (string) base64_decode($given['cursor'], true), $match)) {
                throw ApiException::invalid(__('This cursor is not valid.'));
            }
            $offset = (int) $match[1];
        }

        return new self($offset, (int) ($given['limit'] ?? 50));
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
