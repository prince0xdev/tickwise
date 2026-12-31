<?php

namespace App\Http\Requests;

use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProjectRequest extends FormRequest
{
    private ?Project $found = null;

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('projects')->where('user_id', $this->user()->id)->ignore($this->project()->id)],
            'color' => ['nullable', 'string', 'max:32'],
            'archived' => ['sometimes', 'required', 'boolean'],
            'hourly_rate' => ['nullable', 'numeric', 'min:0', 'max:9999999999'],
        ];
    }

    /**
     * The project of the address, only if it belongs to the person.
     */
    public function project(): Project
    {
        return $this->found ??= $this->user()->projects()->findOrFail($this->route('project'));
    }
}
