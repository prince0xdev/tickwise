<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ApiScope;
use App\Enums\KeyFormat;
use App\Http\Controllers\Controller;
use App\Http\Resources\ApiKeyResource;
use App\Models\ApiKey;
use App\Services\ListPage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class ApiKeyController extends Controller
{
    /**
     * List your API keys.
     *
     * GET /api/v1/api-keys (v0.1)
     */
    public function index(Request $request): JsonResponse
    {
        $page = ListPage::fromRequest($request);
        [$keys, $next] = $page->cut($request->user()->apiKeys()->latest()->orderBy('id')->offset($page->offset)->limit($page->limit + 1)->get());

        return $this->page(ApiKeyResource::collection($keys), $next);
    }

    /**
     * Create an API key, shown only once.
     *
     * POST /api/v1/api-keys (v0.1)
     */
    public function store(Request $request): JsonResponse
    {
        $given = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'scopes' => ['required', 'list'],
            'scopes.*' => ['distinct', Rule::enum(ApiScope::class)],
            'expires_at' => ['nullable', 'date', 'after:now'],
            'format' => ['nullable', Rule::enum(KeyFormat::class)],
        ]);
        $format = KeyFormat::from($given['format'] ?? KeyFormat::Tickwise->value);
        $expires = isset($given['expires_at']) ? Carbon::parse($given['expires_at'])->utc() : null;
        [$key, $secret] = ApiKey::issue($request->user(), $given['name'], $given['scopes'], $format, $expires);

        return response()->json([
            'secret' => $secret,
            'key' => new ApiKeyResource($key),
            'wakatime_url' => $format === KeyFormat::Wakatime ? rtrim(config('app.url'), '/').'/api/wakatime/v1' : null,
        ], 201);
    }

    /**
     * Revoke an API key.
     *
     * DELETE /api/v1/api-keys/{api_key_id} (v0.1)
     */
    public function destroy(Request $request, string $apiKey): Response
    {
        $request->user()->apiKeys()->findOrFail($apiKey)->delete();

        return response()->noContent();
    }
}
