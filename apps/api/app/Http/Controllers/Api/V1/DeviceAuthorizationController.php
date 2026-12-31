<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApproveDeviceRequest;
use App\Http\Requests\DeviceTokenRequest;
use App\Http\Requests\StartDeviceRequest;
use App\Http\Resources\ApiKeyResource;
use App\Services\DeviceSignIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class DeviceAuthorizationController extends Controller
{
    /**
     * Start signing in from VS Code.
     *
     * POST /api/v1/auth/device (v0.1)
     */
    public function store(StartDeviceRequest $request, DeviceSignIn $devices): JsonResponse
    {
        [$code, $device] = $devices->start($request->validated('client_name'), $request->validated('machine_name'));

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
    public function approve(ApproveDeviceRequest $request, DeviceSignIn $devices): Response
    {
        $devices->answer($request->user(), $request->validated('user_code'), $request->boolean('approve'));

        return response()->noContent();
    }

    /**
     * Get the key after approval.
     *
     * POST /api/v1/auth/device/token (v0.1)
     */
    public function token(DeviceTokenRequest $request, DeviceSignIn $devices): JsonResponse
    {
        [$key, $secret] = $devices->finish($request->validated('device_code'));

        return response()->json(['api_key' => $secret, 'key' => new ApiKeyResource($key)]);
    }
}
