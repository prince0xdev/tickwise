<?php

namespace App\Models;

use Database\Factories\PublicProfileFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'enabled', 'bio', 'show_total_time', 'show_languages', 'show_projects', 'show_ai', 'in_public_leaderboard'])]
class PublicProfile extends Model
{
    /** @use HasFactory<PublicProfileFactory> */
    use HasFactory;

    protected $primaryKey = 'user_id';

    protected $keyType = 'string';

    public $incrementing = false;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'enabled' => false,
        'show_total_time' => false,
        'show_languages' => false,
        'show_projects' => false,
        'show_ai' => false,
        'in_public_leaderboard' => false,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'show_total_time' => 'boolean',
            'show_languages' => 'boolean',
            'show_projects' => 'boolean',
            'show_ai' => 'boolean',
            'in_public_leaderboard' => 'boolean',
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
