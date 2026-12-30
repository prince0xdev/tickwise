<?php

namespace App\Models;

use App\Enums\AgentTool;
use Database\Factories\AgentCounterFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The last totals of an agent that repeats them at each export.
 */
#[Fillable(['user_id', 'tool', 'process', 'totals'])]
class AgentCounter extends Model
{
    /** @use HasFactory<AgentCounterFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'tool' => AgentTool::class,
            'totals' => 'array',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
