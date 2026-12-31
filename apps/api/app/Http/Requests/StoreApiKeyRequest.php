<?php

namespace App\Http\Requests;

use App\Enums\ApiScope;
use App\Enums\KeyFormat;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreApiKeyRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'scopes' => ['required', 'list'],
            'scopes.*' => ['distinct', Rule::enum(ApiScope::class)],
            'expires_at' => ['nullable', 'date', 'after:now'],
            'format' => ['nullable', Rule::enum(KeyFormat::class)],
        ];
    }
}
