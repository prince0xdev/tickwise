<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['username', 'name', 'email', 'password'])]
#[Hidden(['password', 'github_id'])]
class User extends Authenticatable implements HasLocalePreference
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasUuids, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    /**
     * The language of the emails.
     */
    public function preferredLocale(): string
    {
        return $this->settings->locale;
    }

    /**
     * @return HasOne<UserSetting, $this>
     */
    public function settings(): HasOne
    {
        return $this->hasOne(UserSetting::class)->withDefault();
    }

    /**
     * @return HasMany<AccessToken, $this>
     */
    public function accessTokens(): HasMany
    {
        return $this->hasMany(AccessToken::class);
    }

    /**
     * @return HasMany<ApiKey, $this>
     */
    public function apiKeys(): HasMany
    {
        return $this->hasMany(ApiKey::class);
    }

    /**
     * @return HasMany<Machine, $this>
     */
    public function machines(): HasMany
    {
        return $this->hasMany(Machine::class);
    }

    /**
     * @return HasMany<Project, $this>
     */
    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    /**
     * @return HasMany<Heartbeat, $this>
     */
    public function heartbeats(): HasMany
    {
        return $this->hasMany(Heartbeat::class);
    }

    /**
     * @return HasMany<Duration, $this>
     */
    public function durations(): HasMany
    {
        return $this->hasMany(Duration::class);
    }

    /**
     * @return HasMany<DailySummary, $this>
     */
    public function dailySummaries(): HasMany
    {
        return $this->hasMany(DailySummary::class);
    }

    /**
     * @return HasMany<BackgroundJob, $this>
     */
    public function backgroundJobs(): HasMany
    {
        return $this->hasMany(BackgroundJob::class);
    }

    /**
     * @return HasMany<AiSession, $this>
     */
    public function aiSessions(): HasMany
    {
        return $this->hasMany(AiSession::class);
    }

    /**
     * @return HasMany<AiUsageEvent, $this>
     */
    public function aiUsageEvents(): HasMany
    {
        return $this->hasMany(AiUsageEvent::class);
    }

    /**
     * @return HasMany<Goal, $this>
     */
    public function goals(): HasMany
    {
        return $this->hasMany(Goal::class);
    }

    /**
     * @return HasMany<Export, $this>
     */
    public function exports(): HasMany
    {
        return $this->hasMany(Export::class);
    }

    /**
     * @return HasOne<AssistantProvider, $this>
     */
    public function assistantProvider(): HasOne
    {
        return $this->hasOne(AssistantProvider::class);
    }

    /**
     * @return HasMany<Conversation, $this>
     */
    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }

    /**
     * @return HasMany<Integration, $this>
     */
    public function integrations(): HasMany
    {
        return $this->hasMany(Integration::class);
    }

    /**
     * @return HasMany<Repository, $this>
     */
    public function repositories(): HasMany
    {
        return $this->hasMany(Repository::class);
    }

    /**
     * @return HasMany<CustomRule, $this>
     */
    public function customRules(): HasMany
    {
        return $this->hasMany(CustomRule::class);
    }

    /**
     * @return HasMany<ExternalDuration, $this>
     */
    public function externalDurations(): HasMany
    {
        return $this->hasMany(ExternalDuration::class);
    }

    /**
     * @return HasOne<ReportSetting, $this>
     */
    public function reportSettings(): HasOne
    {
        return $this->hasOne(ReportSetting::class);
    }

    /**
     * @return HasOne<PublicProfile, $this>
     */
    public function publicProfile(): HasOne
    {
        return $this->hasOne(PublicProfile::class);
    }

    /**
     * @return HasMany<Embed, $this>
     */
    public function embeds(): HasMany
    {
        return $this->hasMany(Embed::class);
    }

    /**
     * @return BelongsToMany<Leaderboard, $this>
     */
    public function leaderboards(): BelongsToMany
    {
        return $this->belongsToMany(Leaderboard::class)->withTimestamps();
    }

    /**
     * @return BelongsToMany<Team, $this, TeamMember>
     */
    public function teams(): BelongsToMany
    {
        return $this->belongsToMany(Team::class)->using(TeamMember::class)->withPivot('role')->withTimestamps();
    }

    /**
     * @return HasMany<SharingConsent, $this>
     */
    public function sharingConsents(): HasMany
    {
        return $this->hasMany(SharingConsent::class);
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /**
     * @return HasMany<Webhook, $this>
     */
    public function webhooks(): HasMany
    {
        return $this->hasMany(Webhook::class);
    }

    /**
     * @return HasMany<OauthApp, $this>
     */
    public function oauthApps(): HasMany
    {
        return $this->hasMany(OauthApp::class);
    }

    /**
     * @return HasMany<OauthGrant, $this>
     */
    public function oauthGrants(): HasMany
    {
        return $this->hasMany(OauthGrant::class);
    }
}
