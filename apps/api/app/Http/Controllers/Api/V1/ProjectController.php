<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListProjectsRequest;
use App\Http\Requests\MergeProjectRequest;
use App\Http\Requests\PeriodListRequest;
use App\Http\Requests\UpdateProjectRequest;
use App\Http\Resources\BackgroundJobResource;
use App\Http\Resources\ProjectResource;
use App\Services\Projects;
use App\Services\Statistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectController extends Controller
{
    /**
     * List your projects.
     *
     * GET /api/v1/projects (v0.1)
     */
    public function index(ListProjectsRequest $request, Projects $projects): JsonResponse
    {
        $page = $request->listPage();
        $archived = $request->filled('archived') ? $request->boolean('archived') : null;
        [$found, $next] = $page->cut($projects->list($request->user(), $page, $request->validated('search'), $archived));

        return $this->page(ProjectResource::collection($found), $next);
    }

    /**
     * Read a project.
     *
     * GET /api/v1/projects/{project_id} (v0.1)
     */
    public function show(Request $request, Projects $projects, string $project): JsonResponse
    {
        return response()->json(new ProjectResource($projects->withTime($request->user())->findOrFail($project)));
    }

    /**
     * Update a project.
     *
     * PATCH /api/v1/projects/{project_id} (v0.1)
     */
    public function update(UpdateProjectRequest $request, Projects $projects): JsonResponse
    {
        $project = $request->project();
        $project->update($request->validated());

        return response()->json(new ProjectResource($projects->withTime($request->user())->findOrFail($project->id)));
    }

    /**
     * Merge another project into this one.
     *
     * POST /api/v1/projects/{project_id}/merge (v0.1)
     */
    public function merge(MergeProjectRequest $request, Projects $projects, string $project): JsonResponse
    {
        $target = $request->user()->projects()->findOrFail($project);
        $job = $projects->merge($request->user(), $target, $request->validated('source_project_id'));

        return response()->json(new BackgroundJobResource($job), 202);
    }

    /**
     * Time per branch.
     *
     * GET /api/v1/projects/{project_id}/branches (v0.1)
     */
    public function branches(PeriodListRequest $request, Statistics $statistics, string $project): JsonResponse
    {
        $found = $request->user()->projects()->findOrFail($project);
        $page = $request->listPage();

        return $this->page(...$page->cut($statistics->branches($request->user(), $found, $request->period())->slice($page->offset)));
    }

    /**
     * Most worked-on files.
     *
     * GET /api/v1/projects/{project_id}/files (v0.1)
     */
    public function files(PeriodListRequest $request, Statistics $statistics, string $project): JsonResponse
    {
        $found = $request->user()->projects()->findOrFail($project);
        $page = $request->listPage();

        return $this->page(...$page->cut($statistics->files($request->user(), $found, $request->period())->slice($page->offset)));
    }
}
