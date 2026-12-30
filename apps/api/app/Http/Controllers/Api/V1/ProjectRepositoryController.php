<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class ProjectRepositoryController extends Controller
{
    /**
     * Link a repository to the project.
     *
     * PUT /api/v1/projects/{project_id}/repository (v0.3)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Unlink the repository.
     *
     * DELETE /api/v1/projects/{project_id}/repository (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Commits and coding time.
     *
     * GET /api/v1/projects/{project_id}/commits (v0.3)
     */
    public function commits(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Pull requests and coding time.
     *
     * GET /api/v1/projects/{project_id}/pull-requests (v0.3)
     */
    public function pullRequests(): JsonResponse
    {
        return $this->notImplemented();
    }
}
