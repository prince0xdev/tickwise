<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        JsonResource::withoutWrapping();
        // A forgotten with() fails here and in the tests, never for people.
        Model::preventLazyLoading(! $this->app->isProduction());

        // The website calls the API from its own server: many people can share one address.
        RateLimiter::for('api', fn (Request $request) => $request->user()
            ? Limit::perMinute(600)->by($request->user()->id)
            : Limit::perMinute(300)->by($request->ip()));
        // So passwords are protected by account, not by address.
        RateLimiter::for('sign-in', fn (Request $request) => Limit::perMinute(10)->by($this->emailOf($request)));
        RateLimiter::for('password-link', fn (Request $request) => Limit::perHour(5)->by($this->emailOf($request)));
        RateLimiter::for('device-approval', fn (Request $request) => Limit::perMinute(20)->by($request->user()->id));
    }

    private function emailOf(Request $request): string
    {
        $email = $request->input('email');

        return is_string($email) ? Str::lower(trim($email)) : '';
    }
}
