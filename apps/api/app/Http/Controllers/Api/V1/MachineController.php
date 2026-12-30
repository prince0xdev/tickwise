<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class MachineController extends Controller
{
    /**
     * List your machines.
     *
     * GET /api/v1/machines (v0.1)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Rename a machine.
     *
     * PATCH /api/v1/machines/{machine_id} (v0.1)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Forget a machine.
     *
     * DELETE /api/v1/machines/{machine_id} (v0.1)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }
}
