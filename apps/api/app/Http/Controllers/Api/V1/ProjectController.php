<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ProjectController extends Controller
{
    /**
     * List your projects.
     *
     * GET /api/v1/projects (v0.1)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read a project.
     *
     * GET /api/v1/projects/{project_id} (v0.1)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a project.
     *
     * PATCH /api/v1/projects/{project_id} (v0.1)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Merge another project into this one.
     *
     * POST /api/v1/projects/{project_id}/merge (v0.1)
     */
    public function merge(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Time per branch.
     *
     * GET /api/v1/projects/{project_id}/branches (v0.1)
     */
    public function branches(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Most worked-on files.
     *
     * GET /api/v1/projects/{project_id}/files (v0.1)
     */
    public function files(): JsonResponse
    {
        return $this->notImplemented();
    }
}
