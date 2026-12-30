<?php

namespace App\Http\Resources;

use App\Models\Heartbeat;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Heartbeat
 */
class HeartbeatResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->client_id,
            ...$this->only(['entity', 'type']),
            'time' => (float) $this->time,
            'category' => $this->category,
            'project' => $this->project?->name,
            ...$this->only(['branch', 'language', 'editor']),
            'machine' => $this->machine?->name,
            ...$this->only([
                'is_write', 'lines', 'line_number', 'cursor_position',
                'human_lines_changed', 'ai_lines_changed', 'unknown_lines_changed', 'ai_session_id',
            ]),
        ];
    }
}
