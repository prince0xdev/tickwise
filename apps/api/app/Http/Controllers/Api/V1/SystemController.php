<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ListPage;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Throwable;

class SystemController extends Controller
{
    private const LANGUAGES = [
        'C', 'C#', 'C++', 'CSS', 'Dart', 'Go', 'HTML', 'Java', 'JavaScript', 'JSON', 'Kotlin', 'Lua', 'Markdown', 'PHP',
        'Python', 'Ruby', 'Rust', 'SQL', 'Swift', 'TypeScript', 'YAML',
    ];

    /**
     * Instance status.
     *
     * GET /api/v1/health (v0.1)
     */
    public function health(): JsonResponse
    {
        $database = $this->works(fn () => DB::select('select 1'));
        $queue = $this->works(fn () => Queue::size());

        return response()->json([
            'status' => $database && $queue ? 'ok' : 'degraded',
            'database' => $database ? 'ok' : 'down',
            'queue' => $queue ? 'ok' : 'down',
        ]);
    }

    /**
     * Instance version and options.
     *
     * GET /api/v1/meta (v0.1)
     */
    public function meta(): JsonResponse
    {
        return response()->json([
            'version' => config('tickwise.version'),
            'min_extension_version' => config('tickwise.min_extension_version'),
            'public_instance' => config('tickwise.public_instance'),
            'registration_open' => config('tickwise.registration_open'),
            'github_sign_in' => filled(config('services.github.client_id')) && filled(config('services.github.client_secret')),
        ]);
    }

    /**
     * Recognized languages.
     *
     * GET /api/v1/languages (v0.1)
     */
    public function languages(Request $request): JsonResponse
    {
        $page = ListPage::fromRequest($request);
        $languages = collect(self::LANGUAGES)->map(fn (string $name) => ['id' => mb_strtolower($name), 'name' => $name]);

        return $this->page(...$page->cut($languages->slice($page->offset)));
    }

    /**
     * The answer says what is down, so an exception must not stop it.
     */
    private function works(Closure $try): bool
    {
        try {
            $try();

            return true;
        } catch (Throwable $exception) {
            report($exception);

            return false;
        }
    }
}
