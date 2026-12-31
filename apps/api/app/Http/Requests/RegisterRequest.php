<?php

namespace App\Http\Requests;

use App\Exceptions\ApiException;
use App\Services\Accounts;
use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:255'],
            'username' => ['required', 'string', 'regex:'.Accounts::USERNAME],
            'password' => ['required', 'string', 'min:12', 'max:255'],
            'locale' => ['nullable', 'in:fr,en'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (! config('tickwise.registration_open')) {
            throw ApiException::invalid(__('Sign-ups are closed on this server.'), 'registration_closed');
        }
    }
}
