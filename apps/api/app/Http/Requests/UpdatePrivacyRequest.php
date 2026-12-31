<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePrivacyRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...array_fill_keys(['hide_file_names', 'hide_folder_names', 'hide_branch_names', 'hide_project_names'], ['sometimes', 'required', 'boolean']),
            ...array_fill_keys(['include', 'exclude'], ['sometimes', 'list', 'max:500']),
            ...array_fill_keys(['include.*', 'exclude.*'], ['string', 'max:1024']),
        ];
    }
}
