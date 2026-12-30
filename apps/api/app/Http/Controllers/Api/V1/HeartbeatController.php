<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\PeriodRequest;
use App\Http\Resources\HeartbeatResource;
use App\Jobs\RecalculateTime;
use App\Models\Heartbeat;
use App\Models\User;
use App\Services\HeartbeatReceiver;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HeartbeatController extends Controller
{
    /**
     * Send a heartbeat.
     *
     * POST /api/v1/heartbeats (v0.1)
     */
    public function store(Request $request, HeartbeatReceiver $receiver): JsonResponse
    {
        [$result] = $receiver->receive($request->user(), [$request->json()->all()]);
        if ($result['status'] === 'rejected') {
            throw ApiException::invalid($result['error']);
        }

        return response()->json($result, 202);
    }

    /**
     * List your heartbeats.
     *
     * GET /api/v1/heartbeats (v0.1)
     */
    public function index(PeriodRequest $request): JsonResponse
    {
        $limit = (int) ($request->validate(['limit' => ['nullable', 'integer', 'between:1,100']])['limit'] ?? 50);
        $beats = $this->within($request)->with(['project:id,name', 'machine:id,name'])
            ->tap(fn (Builder $query) => $this->after($query, $request->query('cursor')))
            ->orderBy('time')->orderBy('id')->limit($limit + 1)->get();
        $last = $beats->count() > $limit ? $beats[$limit - 1] : null;

        return $this->page(HeartbeatResource::collection($beats->take($limit)), $last === null ? null : base64_encode("{$last->time}|{$last->id}"));
    }

    /**
     * Delete the heartbeats of a period.
     *
     * DELETE /api/v1/heartbeats (v0.1)
     */
    public function destroy(PeriodRequest $request): JsonResponse
    {
        $period = $request->period();
        $deleted = $this->within($request)->delete();
        if ($deleted > 0) {
            RecalculateTime::dispatch($request->user(), [[(float) $period->start(), (float) $period->end()]]);
        }

        return response()->json(['deleted' => $deleted]);
    }

    /**
     * Send up to 100 heartbeats.
     *
     * POST /api/v1/heartbeats/batch (v0.1)
     */
    public function storeBatch(Request $request, HeartbeatReceiver $receiver): JsonResponse
    {
        $given = $request->validate(['heartbeats' => ['required', 'list', 'min:1', 'max:100']]);
        $results = $receiver->receive($request->user(), $given['heartbeats']);
        $counts = array_count_values(array_column($results, 'status'));

        return response()->json([
            'accepted' => $counts['accepted'] ?? 0,
            'duplicates' => $counts['duplicate'] ?? 0,
            'rejected' => $counts['rejected'] ?? 0,
            'results' => $results,
        ], 202);
    }

    /**
     * @return HasMany<Heartbeat, User>
     */
    private function within(PeriodRequest $request): HasMany
    {
        $period = $request->period();

        return $request->user()->heartbeats()->where('time', '>=', $period->start())->where('time', '<', $period->end())
            ->when($request->projectId(), fn (Builder $query, string $id) => $query->where('project_id', $id));
    }

    /**
     * Resumes after a heartbeat, not after a count: new ones can arrive between two pages.
     *
     * @param  Builder<Heartbeat>  $query
     */
    private function after(Builder $query, mixed $cursor): void
    {
        if ($cursor === null) {
            return;
        }
        if (! is_string($cursor) || ! preg_match('/^(\d{1,10}\.\d{6})\|(\d{1,18})$/', (string) base64_decode($cursor, true), $match)) {
            throw ApiException::invalid(__('This cursor is not valid.'));
        }
        $query->where(fn (Builder $query) => $query->where('time', '>', $match[1])
            ->orWhere(fn (Builder $query) => $query->where('time', $match[1])->where('id', '>', (int) $match[2])));
    }
}
