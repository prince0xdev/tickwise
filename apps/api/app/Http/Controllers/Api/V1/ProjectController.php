<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\JobKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\PeriodRequest;
use App\Http\Resources\BackgroundJobResource;
use App\Http\Resources\ProjectResource;
use App\Jobs\MergeProjects;
use App\Models\DailySummary;
use App\Models\Project;
use App\Models\User;
use App\Services\ListPage;
use App\Services\Period;
use App\Services\Statistics;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectController extends Controller
{
    /**
     * List your projects.
     *
     * GET /api/v1/projects (v0.1)
     */
    public function index(Request $request): JsonResponse
    {
        $page = ListPage::fromRequest($request);
        $search = $request->validate(['search' => ['nullable', 'string', 'max:255'], 'archived' => ['nullable', 'in:true,false,1,0']])['search'] ?? null;
        $projects = $this->withTime($request->user())
            ->when($search, fn ($query) => $query->whereLike('name', "%{$search}%"))
            ->when($request->filled('archived'), fn ($query) => $query->where('archived', $request->boolean('archived')))
            ->orderByDesc('human_seconds')->orderByDesc('last_seen_at')->orderBy('id')
            ->offset($page->offset)->limit($page->limit + 1)->get();
        [$projects, $next] = $page->cut($projects);

        return $this->page(ProjectResource::collection($projects), $next);
    }

    /**
     * Read a project.
     *
     * GET /api/v1/projects/{project_id} (v0.1)
     */
    public function show(Request $request, string $project): JsonResponse
    {
        return $this->answer($request->user(), $project);
    }

    /**
     * Update a project.
     *
     * PATCH /api/v1/projects/{project_id} (v0.1)
     */
    public function update(Request $request, string $project): JsonResponse
    {
        $user = $request->user();
        $found = $user->projects()->findOrFail($project);
        $found->update($request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('projects')->where('user_id', $user->id)->ignore($found->id)],
            'color' => ['nullable', 'string', 'max:32'],
            'archived' => ['sometimes', 'required', 'boolean'],
            'hourly_rate' => ['nullable', 'numeric', 'min:0', 'max:9999999999'],
        ]));

        return $this->answer($user, $found->id);
    }

    /**
     * Merge another project into this one.
     *
     * POST /api/v1/projects/{project_id}/merge (v0.1)
     */
    public function merge(Request $request, string $project): JsonResponse
    {
        $user = $request->user();
        $target = $user->projects()->findOrFail($project);
        $given = $request->validate(['source_project_id' => ['required', 'uuid']])['source_project_id'];
        $source = $user->projects()->find($given);
        if ($source === null || $source->is($target)) {
            throw ValidationException::withMessages(['source_project_id' => __('Choose another of your projects.')]);
        }
        $job = $user->backgroundJobs()->create(['kind' => JobKind::Recompute]);
        MergeProjects::dispatch($job, $source->id, $target->id);

        return response()->json(new BackgroundJobResource($job->refresh()), 202);
    }

    /**
     * Time per branch.
     *
     * GET /api/v1/projects/{project_id}/branches (v0.1)
     */
    public function branches(PeriodRequest $request, Statistics $statistics, string $project): JsonResponse
    {
        $found = $request->user()->projects()->findOrFail($project);
        $page = ListPage::fromRequest($request);

        return $this->page(...$page->cut($statistics->branches($request->user(), $found, $request->period())->slice($page->offset)));
    }

    /**
     * Most worked-on files.
     *
     * GET /api/v1/projects/{project_id}/files (v0.1)
     */
    public function files(PeriodRequest $request, Statistics $statistics, string $project): JsonResponse
    {
        $found = $request->user()->projects()->findOrFail($project);
        $page = ListPage::fromRequest($request);

        return $this->page(...$page->cut($statistics->files($request->user(), $found, $request->period())->slice($page->offset)));
    }

    private function answer(User $user, string $id): JsonResponse
    {
        return response()->json(new ProjectResource($this->withTime($user)->findOrFail($id)));
    }

    /**
     * The person's projects, with their time of the last 30 days.
     *
     * @return HasMany<Project, User>
     */
    private function withTime(User $user): HasMany
    {
        $today = Period::today($user->settings->timezone)->to;

        return $user->projects()->with('repository')->addSelect(['projects.*', 'human_seconds' => DailySummary::query()
            ->selectRaw('coalesce(sum(human_seconds), 0)')->whereColumn('project_id', 'projects.id')->where('dimension', 'project')
            ->whereBetween('date', [Period::addDays($today, 1 - Statistics::PROJECT_DAYS), $today])]);
    }
}
