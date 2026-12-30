<?php

namespace App\Models;

use Database\Factories\OauthTokenFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['oauth_grant_id', 'access_token_hash', 'refresh_token_hash', 'expires_at', 'refresh_expires_at'])]
#[Hidden(['access_token_hash', 'refresh_token_hash'])]
class OauthToken extends Model
{
    /** @use HasFactory<OauthTokenFactory> */
    use HasFactory, HasUuids;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'refresh_expires_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<OauthGrant, $this>
     */
    public function grant(): BelongsTo
    {
        return $this->belongsTo(OauthGrant::class, 'oauth_grant_id');
    }
}
