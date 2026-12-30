<?php

namespace App\Models;

use App\Enums\AgentTool;
use Database\Factories\AiUsageEventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'client_id', 'ai_session_id', 'project_id', 'model_price_id', 'tool', 'model', 'started_at', 'occurred_at', 'input_tokens', 'output_tokens', 'cache_read_tokens', 'cache_write_tokens', 'reported_cost_usd', 'cost_usd', 'lines_changed', 'agent_seconds'])]
class AiUsageEvent extends Model
{
    /** @use HasFactory<AiUsageEventFactory> */
    use HasFactory;

    public const UPDATED_AT = null;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'input_tokens' => 0,
        'output_tokens' => 0,
        'cache_read_tokens' => 0,
        'cache_write_tokens' => 0,
        'cost_usd' => 0,
        'lines_changed' => 0,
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
            'tool' => AgentTool::class,
            'started_at' => 'datetime',
            'occurred_at' => 'datetime',
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'cache_read_tokens' => 'integer',
            'cache_write_tokens' => 'integer',
            'reported_cost_usd' => 'decimal:8',
            'cost_usd' => 'decimal:8',
            'lines_changed' => 'integer',
            'agent_seconds' => 'decimal:3',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * @return BelongsTo<AiSession, $this>
     */
    public function aiSession(): BelongsTo
    {
        return $this->belongsTo(AiSession::class);
    }

    /**
     * @return BelongsTo<ModelPrice, $this>
     */
    public function modelPrice(): BelongsTo
    {
        return $this->belongsTo(ModelPrice::class);
    }
}
