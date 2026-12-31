<?php

namespace App\Http\Requests;

use App\Exceptions\ApiException;
use Illuminate\Validation\Rule;

class TimelineRequest extends PeriodRequest
{
    /** How many days each interval allows, so an answer keeps a reasonable size. */
    private const LONGEST = ['15m' => 31, 'hour' => 400, 'day' => 7320, 'week' => 7320, 'month' => 7320];

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'interval' => ['required', Rule::in(array_keys(self::LONGEST))],
        ];
    }

    protected function passedValidation(): void
    {
        $longest = self::LONGEST[$this->validated('interval')];
        if ($this->period()->length() > $longest) {
            throw ApiException::invalid(__('This period is too long for this interval: :count days at most.', ['count' => $longest]));
        }
    }
}
