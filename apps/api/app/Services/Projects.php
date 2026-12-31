<?php

namespace App\Services;

use App\Enums\JobKind;
use App\Jobs\MergeProjects;
use App\Models\BackgroundJob;
use App\Models\DailySummary;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class Projects
{
    /**
     * The most worked-on first. One more than the page, to know if another follows.
     *
     * @return Collection<int, Project>
     */
    public function list(User $user, ListPage $page, ?string $search, ?bool $archived): Collection
    {
        return $this->withTime($user)
            ->when($search, fn ($query) => $query->whereLike('name', "%{$search}%"))
            ->when($archived !== null, fn ($query) => $query->where('archived', $archived))
            ->orderByDesc('human_seconds')->orderByDesc('last_seen_at')->orderBy('id')
            ->offset($page->offset)->limit($page->limit + 1)->get();
    }

    /**
     * The person's projects, with their time of the last 30 days.
     *
     * @return HasMany<Project, User>
     */
    public function withTime(User $user): HasMany
    {
        $today = Period::today($user->settings->timezone)->to;

        return $user->projects()->with('repository')->addSelect(['projects.*', 'human_seconds' => DailySummary::query()
            ->selectRaw('coalesce(sum(human_seconds), 0)')->whereColumn('project_id', 'projects.id')->where('dimension', 'project')
            ->whereBetween('date', [Period::addDays($today, 1 - Statistics::PROJECT_DAYS), $today])]);
    }

    /**
     * Moves a project into another one, in the queue.
     */
    public function merge(User $user, Project $target, string $sourceId): BackgroundJob
    {
        $source = $user->projects()->find($sourceId);
        if ($source === null || $source->is($target)) {
            throw ValidationException::withMessages(['source_project_id' => __('Choose another of your projects.')]);
        }
        $job = $user->backgroundJobs()->create(['kind' => JobKind::Recompute]);
        MergeProjects::dispatch($job, $source->id, $target->id);

        return $job->refresh();
    }
}
