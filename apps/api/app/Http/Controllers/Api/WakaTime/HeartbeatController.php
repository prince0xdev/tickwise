<?php

namespace App\Http\Controllers\Api\WakaTime;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Services\HeartbeatReceiver;
use App\Services\WakatimeHeartbeat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HeartbeatController extends Controller
{
    /**
     * Send a heartbeat.
     *
     * POST /api/wakatime/v1/users/current/heartbeats (v0.1)
     */
    public function store(Request $request, HeartbeatReceiver $receiver, WakatimeHeartbeat $wakatime): JsonResponse
    {
        [[$answer, $status]] = $this->receive($request, [$request->json()->all()], $receiver, $wakatime);
        if ($status !== 201) {
            throw ApiException::invalid($answer['error']);
        }

        return response()->json($answer, 202);
    }

    /**
     * Send several heartbeats.
     *
     * POST /api/wakatime/v1/users/current/heartbeats.bulk (v0.1)
     */
    public function storeBulk(Request $request, HeartbeatReceiver $receiver, WakatimeHeartbeat $wakatime): JsonResponse
    {
        $given = $request->json()->all();
        if ($given === [] || ! array_is_list($given) || count($given) > 1000) {
            throw ApiException::invalid(__('Send a list of 1 to 1,000 heartbeats.'));
        }

        return response()->json(['responses' => $this->receive($request, $given, $receiver, $wakatime)], 202);
    }

    /**
     * One pair per heartbeat, in the same order: the answer, then its status.
     *
     * @param  list<mixed>  $given
     * @return list<array{array<string, mixed>, int}>
     */
    private function receive(Request $request, array $given, HeartbeatReceiver $receiver, WakatimeHeartbeat $wakatime): array
    {
        $machine = rawurldecode((string) $request->header('X-Machine-Name'));
        $beats = array_map(fn (mixed $raw) => $wakatime->read($raw, mb_check_encoding($machine, 'UTF-8') ? $machine : null), $given);
        $results = array_combine(
            array_keys(array_filter($beats)),
            $receiver->receive($request->user(), array_values(array_filter($beats))),
        );

        return array_map(function (?array $beat, int $index) use ($results): array {
            if ($beat === null) {
                return [['error' => __('The heartbeat needs an entity and a time.')], 400];
            }
            if ($results[$index]['status'] === 'rejected') {
                return [['error' => $results[$index]['error']], 400];
            }

            return [['data' => ['id' => $beat['id'], 'entity' => $beat['entity'], 'type' => $beat['type'], 'time' => $beat['time']]], 201];
        }, $beats, array_keys($beats));
    }
}
