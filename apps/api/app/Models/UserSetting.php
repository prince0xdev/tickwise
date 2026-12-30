<?php

namespace App\Models;

use Database\Factories\UserSettingFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'timezone', 'locale', 'idle_timeout_minutes', 'week_start', 'currency', 'hide_file_names', 'hide_folder_names', 'hide_branch_names', 'hide_project_names', 'include', 'exclude'])]
class UserSetting extends Model
{
    /** @use HasFactory<UserSettingFactory> */
    use HasFactory;

    protected $primaryKey = 'user_id';

    protected $keyType = 'string';

    public $incrementing = false;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'timezone' => 'UTC',
        'locale' => 'en',
        'idle_timeout_minutes' => 15,
        'week_start' => 'monday',
        'currency' => 'USD',
        'hide_file_names' => false,
        'hide_folder_names' => false,
        'hide_branch_names' => false,
        'hide_project_names' => false,
        'include' => '[]',
        'exclude' => '[]',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'idle_timeout_minutes' => 'integer',
            'hide_file_names' => 'boolean',
            'hide_folder_names' => 'boolean',
            'hide_branch_names' => 'boolean',
            'hide_project_names' => 'boolean',
            'include' => 'array',
            'exclude' => 'array',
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
