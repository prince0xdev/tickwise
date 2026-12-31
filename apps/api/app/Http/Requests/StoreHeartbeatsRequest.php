<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Each heartbeat is checked alone by HeartbeatReceiver: a wrong one never refuses the others.
 */
class StoreHeartbeatsRequest extends FormRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'heartbeats' => ['required', 'list', 'min:1', 'max:100'],
        ];
    }
}
