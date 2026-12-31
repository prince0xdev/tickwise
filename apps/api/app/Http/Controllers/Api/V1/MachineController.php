<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Requests\UpdateMachineRequest;
use App\Http\Resources\MachineResource;
use App\Services\Machines;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class MachineController extends Controller
{
    /**
     * List your machines.
     *
     * GET /api/v1/machines (v0.1)
     */
    public function index(ListRequest $request): JsonResponse
    {
        $page = $request->listPage();
        [$machines, $next] = $page->cut($request->user()->machines()->latest('last_seen_at')->orderBy('id')->offset($page->offset)->limit($page->limit + 1)->get());

        return $this->page(MachineResource::collection($machines), $next);
    }

    /**
     * Rename a machine.
     *
     * PATCH /api/v1/machines/{machine_id} (v0.1)
     */
    public function update(UpdateMachineRequest $request, string $machine): JsonResponse
    {
        $found = $request->user()->machines()->findOrFail($machine);
        $found->update($request->validated());

        return response()->json(new MachineResource($found));
    }

    /**
     * Forget a machine.
     *
     * DELETE /api/v1/machines/{machine_id} (v0.1)
     */
    public function destroy(Request $request, Machines $machines, string $machine): Response
    {
        $machines->forget($request->user()->machines()->findOrFail($machine));

        return response()->noContent();
    }
}
