<?php

namespace App\Models;

use Database\Factories\TeamFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['name', 'slug'])]
class Team extends Model
{
    /** @use HasFactory<TeamFactory> */
    use HasFactory, HasUuids;

    /**
     * @return BelongsToMany<User, $this, TeamMember>
     */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->using(TeamMember::class)->withPivot('role')->withTimestamps();
    }

    /**
     * @return HasMany<TeamInvitation, $this>
     */
    public function invitations(): HasMany
    {
        return $this->hasMany(TeamInvitation::class);
    }

    /**
     * @return HasMany<SharingConsent, $this>
     */
    public function consents(): HasMany
    {
        return $this->hasMany(SharingConsent::class);
    }

    /**
     * @return HasMany<TeamDashboard, $this>
     */
    public function dashboards(): HasMany
    {
        return $this->hasMany(TeamDashboard::class);
    }

    /**
     * @return HasOne<AiBudget, $this>
     */
    public function aiBudget(): HasOne
    {
        return $this->hasOne(AiBudget::class);
    }
}
