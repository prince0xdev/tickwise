<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiKeyResource;
use App\Services\DeviceSignIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class DeviceAuthorizationController extends Controller
{
    /**
     * Start signing in from VS Code.
     *
     * POST /api/v1/auth/device (v0.1)
     */
    public function store(Request $request, DeviceSignIn $devices): JsonResponse
    {
        $given = $request->validate(['client_name' => ['required', 'string', 'max:255'], 'machine_name' => ['required', 'string', 'max:255']]);
        [$code, $device] = $devices->start($given['client_name'], $given['machine_name']);

        return response()->json([
            'device_code' => $code,
            'user_code' => $device->user_code,
            'verification_uri' => config('tickwise.site_url').'/device',
            'expires_in' => DeviceSignIn::LASTS,
            'interval' => DeviceSignIn::INTERVAL,
        ], 201);
    }

    /**
     * Approve a device from the website.
     *
     * POST /api/v1/auth/device/approve (v0.1)
     */
    public function approve(Request $request, DeviceSignIn $devices): Response
    {
        $given = $request->validate(['user_code' => ['required', 'string'], 'approve' => ['required', 'boolean']]);
        $devices->answer($request->user(), $given['user_code'], (bool) $given['approve']);

        return response()->noContent();
    }

    /**
     * Get the key after approval.
     *
     * POST /api/v1/auth/device/token (v0.1)
     */
    public function token(Request $request, DeviceSignIn $devices): JsonResponse
    {
        [$key, $secret] = $devices->finish($request->validate(['device_code' => ['required', 'string']])['device_code']);

        return response()->json(['api_key' => $secret, 'key' => new ApiKeyResource($key)]);
    }
}
