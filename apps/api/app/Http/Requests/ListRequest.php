<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ReadsPage;
use Illuminate\Foundation\Http\FormRequest;

class ListRequest extends FormRequest
{
    use ReadsPage;

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...$this->pageRules(),
        ];
    }
}
