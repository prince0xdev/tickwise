<?php

namespace App\Models;

use App\Enums\DeviceStatus;
use Database\Factories\DeviceAuthorizationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'device_code_hash', 'user_code', 'client_name', 'machine_name', 'status', 'last_polled_at', 'expires_at'])]
#[Hidden(['device_code_hash'])]
class DeviceAuthorization extends Model
{
    /** @use HasFactory<DeviceAuthorizationFactory> */
    use HasFactory, HasUuids, MassPrunable;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'pending',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => DeviceStatus::class,
            'last_polled_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    /**
     * What has expired is deleted every day.
     *
     * @return Builder<static>
     */
    public function prunable(): Builder
    {
        return static::query()->where('expires_at', '<', now()->subDay());
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
