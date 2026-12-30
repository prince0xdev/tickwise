<?php

namespace App\Models;

use Database\Factories\OauthAppFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['user_id', 'name', 'client_id', 'client_secret_hash', 'redirect_uris', 'confidential'])]
#[Hidden(['client_secret_hash'])]
class OauthApp extends Model
{
    /** @use HasFactory<OauthAppFactory> */
    use HasFactory, HasUuids;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'confidential' => true,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'redirect_uris' => 'array',
            'confidential' => 'boolean',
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
     * @return HasMany<OauthGrant, $this>
     */
    public function grants(): HasMany
    {
        return $this->hasMany(OauthGrant::class);
    }

    /**
     * @return HasMany<OauthRequest, $this>
     */
    public function requests(): HasMany
    {
        return $this->hasMany(OauthRequest::class);
    }
}
