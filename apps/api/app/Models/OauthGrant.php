<?php

namespace App\Models;

use App\Enums\ApiScope;
use Database\Factories\OauthGrantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\AsEnumCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['user_id', 'oauth_app_id', 'scopes', 'last_used_at'])]
class OauthGrant extends Model
{
    /** @use HasFactory<OauthGrantFactory> */
    use HasFactory, HasUuids;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'scopes' => AsEnumCollection::of(ApiScope::class),
            'last_used_at' => 'datetime',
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
     * @return BelongsTo<OauthApp, $this>
     */
    public function app(): BelongsTo
    {
        return $this->belongsTo(OauthApp::class, 'oauth_app_id');
    }

    /**
     * @return HasMany<OauthToken, $this>
     */
    public function tokens(): HasMany
    {
        return $this->hasMany(OauthToken::class);
    }
}
