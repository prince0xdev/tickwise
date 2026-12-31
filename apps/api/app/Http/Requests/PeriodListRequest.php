<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ReadsPage;

/**
 * A list that belongs to a period.
 */
class PeriodListRequest extends PeriodRequest
{
    use ReadsPage;

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            ...$this->pageRules(),
        ];
    }
}
