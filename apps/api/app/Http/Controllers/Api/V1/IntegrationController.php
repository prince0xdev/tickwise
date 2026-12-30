<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class IntegrationController extends Controller
{
    /**
     * List your integrations.
     *
     * GET /api/v1/integrations (v0.3)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Get the sign-in link.
     *
     * POST /api/v1/integrations/{provider}/connect (v0.3)
     */
    public function connect(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Finish signing in.
     *
     * GET /api/v1/integrations/{provider}/callback (v0.3)
     */
    public function callback(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Configure an integration.
     *
     * PATCH /api/v1/integrations/{integration_id} (v0.3)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Disconnect an integration.
     *
     * DELETE /api/v1/integrations/{integration_id} (v0.3)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * List the repositories you can access.
     *
     * GET /api/v1/integrations/{integration_id}/repositories (v0.3)
     */
    public function repositories(): JsonResponse
    {
        return $this->notImplemented();
    }
}
