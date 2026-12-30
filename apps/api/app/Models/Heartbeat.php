<?php

namespace App\Models;

use App\Enums\Category;
use App\Enums\HeartbeatType;
use Database\Factories\HeartbeatFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'client_id', 'project_id', 'machine_id', 'ai_session_id', 'time', 'entity', 'type', 'category', 'branch', 'language', 'editor', 'is_write', 'lines', 'line_number', 'cursor_position', 'human_lines_changed', 'ai_lines_changed', 'unknown_lines_changed'])]
class Heartbeat extends Model
{
    /** @use HasFactory<HeartbeatFactory> */
    use HasFactory;

    public const UPDATED_AT = null;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'category' => 'coding',
        'is_write' => false,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'time' => 'decimal:6',
            'type' => HeartbeatType::class,
            'category' => Category::class,
            'is_write' => 'boolean',
            'lines' => 'integer',
            'line_number' => 'integer',
            'cursor_position' => 'integer',
            'human_lines_changed' => 'integer',
            'ai_lines_changed' => 'integer',
            'unknown_lines_changed' => 'integer',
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
     * @return BelongsTo<Machine, $this>
     */
    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    /**
     * @return BelongsTo<AiSession, $this>
     */
    public function aiSession(): BelongsTo
    {
        return $this->belongsTo(AiSession::class);
    }
}
