<?php

namespace App\Http\Requests\Concerns;

use App\Services\ListPage;

/**
 * The cursor and the size of a page, for the requests that read a list.
 */
trait ReadsPage
{
    /**
     * @return array<string, list<string>>
     */
    protected function pageRules(): array
    {
        return ['cursor' => ['nullable', 'string'], 'limit' => ['nullable', 'integer', 'between:1,100']];
    }

    public function limit(): int
    {
        return (int) ($this->validated('limit') ?? 50);
    }

    public function listPage(): ListPage
    {
        return ListPage::at($this->validated('cursor'), $this->limit());
    }
}
