<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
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
    public function update(Request $request): JsonResponse
    {
        $flags = array_fill_keys(['hide_file_names', 'hide_folder_names', 'hide_branch_names', 'hide_project_names'], ['sometimes', 'required', 'boolean']);
        $lists = ['include' => ['sometimes', 'list', 'max:500'], 'include.*' => ['string', 'max:1024'], 'exclude' => ['sometimes', 'list', 'max:500'], 'exclude.*' => ['string', 'max:1024']];
        $settings = $request->user()->settings;
        $settings->fill($request->validate([...$flags, ...$lists]))->save();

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
