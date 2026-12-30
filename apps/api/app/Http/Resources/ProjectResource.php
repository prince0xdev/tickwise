<?php

namespace App\Http\Resources;

use App\Models\Project;
use App\Services\Statistics;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A project read with its "human_seconds", the time of the last 30 days.
 *
 * @mixin Project
 */
class ProjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...$this->only(['id', 'name', 'color', 'archived']),
            'hourly_rate' => $this->hourly_rate === null ? null : (float) $this->hourly_rate,
            'repository' => $this->repository?->only(['id', 'provider', 'full_name', 'url']),
            'first_seen_at' => $this->first_seen_at->toIso8601ZuluString(),
            'last_seen_at' => $this->last_seen_at->toIso8601ZuluString(),
            'totals' => app(Statistics::class)->withoutAgents((int) round((float) $this->human_seconds)),
        ];
    }
}
