<?php

namespace App\Http\Requests;

use App\Services\TimeZones;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSettingsRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'timezone' => ['sometimes', 'required', 'string', 'max:64', 'timezone:all_with_bc'],
            'locale' => ['sometimes', 'required', 'in:fr,en'],
            'idle_timeout_minutes' => ['sometimes', 'required', 'integer', 'between:1,60'],
            'week_start' => ['sometimes', 'required', 'in:monday,sunday'],
            'currency' => ['sometimes', 'required', 'string', 'regex:/^[A-Z]{3}$/'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('timezone')) {
            $this->merge(['timezone' => TimeZones::current($this->input('timezone'))]);
        }
    }
}
