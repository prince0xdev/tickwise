<?php

namespace App\Models;

use App\Enums\ApiScope;
use App\Enums\KeyFormat;
use Database\Factories\ApiKeyFactory;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\AsEnumCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

#[Fillable(['user_id', 'name', 'format', 'prefix', 'secret_hash', 'scopes', 'last_used_at', 'expires_at'])]
#[Hidden(['secret_hash'])]
class ApiKey extends Model
{
    /** @use HasFactory<ApiKeyFactory> */
    use HasFactory, HasUuids;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'format' => 'tickwise',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'format' => KeyFormat::class,
            'scopes' => AsEnumCollection::of(ApiScope::class),
            'last_used_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    /**
     * Makes a key. Its secret is only known here: the database keeps a hash.
     *
     * @param  list<ApiScope|string>  $scopes
     * @return array{self, string}
     */
    public static function issue(User $user, string $name, array $scopes, KeyFormat $format = KeyFormat::Tickwise, ?DateTimeInterface $expiresAt = null): array
    {
        // The tools of WakaTime only accept a UUID, version 4.
        $secret = $format === KeyFormat::Wakatime ? (string) Str::uuid() : 'tw_'.Str::random(40);
        $key = $user->apiKeys()->create([
            'name' => $name,
            'format' => $format,
            'prefix' => substr($secret, 0, 9),
            'secret_hash' => hash('sha256', $secret),
            'scopes' => $scopes,
            'expires_at' => $expiresAt,
        ]);

        return [$key, $secret];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
