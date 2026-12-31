<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\KeyFormat;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Requests\StoreApiKeyRequest;
use App\Http\Resources\ApiKeyResource;
use App\Models\ApiKey;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

class ApiKeyController extends Controller
{
    /**
     * List your API keys.
     *
     * GET /api/v1/api-keys (v0.1)
     */
    public function index(ListRequest $request): JsonResponse
    {
        $page = $request->listPage();
        [$keys, $next] = $page->cut($request->user()->apiKeys()->latest()->orderBy('id')->offset($page->offset)->limit($page->limit + 1)->get());

        return $this->page(ApiKeyResource::collection($keys), $next);
    }

    /**
     * Create an API key, shown only once.
     *
     * POST /api/v1/api-keys (v0.1)
     */
    public function store(StoreApiKeyRequest $request): JsonResponse
    {
        $given = $request->validated();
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
