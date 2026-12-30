<?php

namespace App\Models;

use App\Enums\ApiScope;
use Database\Factories\OauthRequestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\AsEnumCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['oauth_app_id', 'user_id', 'redirect_uri', 'scopes', 'state', 'code_challenge', 'code_hash', 'expires_at'])]
#[Hidden(['state', 'code_challenge', 'code_hash'])]
class OauthRequest extends Model
{
    /** @use HasFactory<OauthRequestFactory> */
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
            'expires_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<OauthApp, $this>
     */
    public function app(): BelongsTo
    {
        return $this->belongsTo(OauthApp::class, 'oauth_app_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
