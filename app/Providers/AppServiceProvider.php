<?php

namespace App\Providers;

use Carbon\Carbon;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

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
    public function boot()
    {
        Carbon::setLocale(config('app.locale'));

        $this->configureRateLimiting();

        // Detectar automáticamente si viene de un proxy HTTPS (ngrok)
        if (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') {
            URL::forceScheme('https');
        }

        // También detectar si la petición original era HTTPS
        if (request()->isSecure()) {
            URL::forceScheme('https');
        }
    }

    /**
     * Named limiters used by route middleware (`throttle:nombre`).
     */
    private function configureRateLimiting(): void
    {
        // Ficha NFC: el TC recorre el bus alumno por alumno. 5/min bloqueaba el embarque.
        RateLimiter::for('ficha-whatsapp', function (Request $request) {
            $maxAttempts = $request->user() ? 90 : 5;

            return Limit::perMinute($maxAttempts)
                ->by('ficha-whatsapp:'.($request->user()?->id ?: $request->ip()))
                ->response(function (Request $request, array $headers) {
                    $retryAfter = $headers['Retry-After'] ?? $headers['retry-after'] ?? 60;
                    $segundos = (int) (is_array($retryAfter) ? ($retryAfter[0] ?? 60) : $retryAfter);

                    return response()->json([
                        'message' => "Demasiados mensajes seguidos. Espera {$segundos} segundos e inténtalo de nuevo.",
                    ], 429, $headers);
                });
        });
    }
}
