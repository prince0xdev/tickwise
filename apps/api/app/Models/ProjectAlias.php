<?php

namespace App\Models;

use Database\Factories\ProjectAliasFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A name sent by the editors, and the project it leads to. The key is the person and the name.
 */
#[Fillable(['user_id', 'name', 'project_id'])]
class ProjectAlias extends Model
{
    /** @use HasFactory<ProjectAliasFactory> */
    use HasFactory;

    protected $primaryKey = null;

    public $incrementing = false;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
