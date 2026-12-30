<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\MachineResource;
use App\Services\ListPage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class MachineController extends Controller
{
    /**
     * List your machines.
     *
     * GET /api/v1/machines (v0.1)
     */
    public function index(Request $request): JsonResponse
    {
        $page = ListPage::fromRequest($request);
        [$machines, $next] = $page->cut($request->user()->machines()->latest('last_seen_at')->orderBy('id')->offset($page->offset)->limit($page->limit + 1)->get());

        return $this->page(MachineResource::collection($machines), $next);
    }

    /**
     * Rename a machine.
     *
     * PATCH /api/v1/machines/{machine_id} (v0.1)
     */
    public function update(Request $request, string $machine): JsonResponse
    {
        $found = $request->user()->machines()->findOrFail($machine);
        $found->update($request->validate(['name' => ['required', 'string', 'max:255']]));

        return response()->json(new MachineResource($found));
    }

    /**
     * Forget a machine.
     *
     * DELETE /api/v1/machines/{machine_id} (v0.1)
     */
    public function destroy(Request $request, string $machine): Response
    {
        $found = $request->user()->machines()->findOrFail($machine);
        DB::transaction(function () use ($found): void {
            // The time stays, without the name of the machine.
            DB::table('daily_summaries')->where('user_id', $found->user_id)->where('dimension', 'machine')->where('value', $found->id)->update(['value' => null]);
            $found->delete();
        });

        return response()->noContent();
    }
}
