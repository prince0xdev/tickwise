<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSettingsRequest;
use App\Jobs\RecalculateTime;
use App\Models\UserSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    /**
     * Read your settings.
     *
     * GET /api/v1/me/settings (v0.1)
     */
    public function show(Request $request): JsonResponse
    {
        return $this->answer($request->user()->settings);
    }

    /**
     * Update your settings.
     *
     * PATCH /api/v1/me/settings (v0.1)
     */
    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $settings = $request->user()->settings;
        $settings->fill($request->validated());
        // The days and the pauses depend on these two: the past is counted again from the heartbeats.
        $changesTime = $settings->isDirty(['timezone', 'idle_timeout_minutes']);
        $settings->save();
        if ($changesTime) {
            RecalculateTime::dispatch($request->user());
        }

        return $this->answer($settings);
    }

    private function answer(UserSetting $settings): JsonResponse
    {
        return response()->json($settings->only(['timezone', 'locale', 'idle_timeout_minutes', 'week_start', 'currency']));
    }
}
