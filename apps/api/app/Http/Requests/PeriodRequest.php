<?php

namespace App\Http\Requests;

use App\Services\Period;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Days in the person's time zone, and a project if needed.
 */
class PeriodRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d', 'after_or_equal:1970-01-02'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', 'before:2200-01-01'],
            'project_id' => ['nullable', 'uuid'],
        ];
    }

    public function period(): Period
    {
        return new Period($this->validated('from'), $this->validated('to'), $this->user()->settings->timezone);
    }

    public function projectId(): ?string
    {
        return $this->validated('project_id');
    }
}
