<?php

namespace App\Http\Requests;

class ListProjectsRequest extends ListRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'search' => ['nullable', 'string', 'max:255'],
            'archived' => ['nullable', 'in:true,false,1,0'],
        ];
    }
}
