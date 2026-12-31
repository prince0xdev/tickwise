<?php

namespace App\Http\Requests;

use App\Services\Accounts;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAccountRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'username' => ['sometimes', 'required', 'string', 'regex:'.Accounts::USERNAME],
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255'],
        ];
    }
}
