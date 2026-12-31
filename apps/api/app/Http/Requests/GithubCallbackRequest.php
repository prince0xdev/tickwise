<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class GithubCallbackRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string'],
            'state' => ['required', 'string'],
        ];
    }
}
