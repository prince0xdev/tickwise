<?php

namespace App\Models;

use App\Enums\PullRequestState;
use Database\Factories\PullRequestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['repository_id', 'number', 'title', 'state', 'url', 'branch', 'commits_count', 'human_seconds', 'agent_seconds'])]
class PullRequest extends Model
{
    /** @use HasFactory<PullRequestFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'commits_count' => 0,
        'human_seconds' => 0,
        'agent_seconds' => 0,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'state' => PullRequestState::class,
            'commits_count' => 'integer',
            'human_seconds' => 'integer',
            'agent_seconds' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Repository, $this>
     */
    public function repository(): BelongsTo
    {
        return $this->belongsTo(Repository::class);
    }
}
