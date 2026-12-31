<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePrivacyRequest;
use App\Models\UserSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrivacyController extends Controller
{
    /**
     * Read your privacy rules.
     *
     * GET /api/v1/me/privacy (v0.1)
     */
    public function show(Request $request): JsonResponse
    {
        return $this->answer($request->user()->settings);
    }

    /**
     * Update your privacy rules.
     *
     * PATCH /api/v1/me/privacy (v0.1)
     */
    public function update(UpdatePrivacyRequest $request): JsonResponse
    {
        $settings = $request->user()->settings;
        $settings->fill($request->validated())->save();

        return $this->answer($settings);
    }

    /**
     * The clients apply these rules before sending: the server never sees what they hide.
     */
    private function answer(UserSetting $settings): JsonResponse
    {
        return response()->json($settings->only(['hide_file_names', 'hide_folder_names', 'hide_branch_names', 'hide_project_names', 'include', 'exclude']));
    }
}
