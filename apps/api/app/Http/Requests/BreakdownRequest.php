<?php

namespace App\Http\Requests;

use App\Services\Statistics;
use Illuminate\Validation\Rule;

class BreakdownRequest extends PeriodRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'by' => ['required', Rule::in(Statistics::DIMENSIONS)],
            'limit' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function limit(): ?int
    {
        $limit = $this->validated('limit');

        return $limit === null ? null : (int) $limit;
    }
}
