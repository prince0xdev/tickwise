<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MergeProjectRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'source_project_id' => ['required', 'uuid'],
        ];
    }
}
