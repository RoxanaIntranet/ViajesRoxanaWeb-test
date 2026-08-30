<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // StartSession already belongs to the web group; appending it again can reset the session.
        $middleware->web(append: [
            \App\Http\Middleware\PreventSearchIndexing::class,
            \App\Http\Middleware\HandleInertiaRequests::class,
            // No AddLinkHeadersForPreloadedAssets: la cabecera Link de Vite
            // supera el buffer de nginx y provoca 502 "upstream sent too big header".
            \App\Http\Middleware\PreventBrowserCache::class,
        ]);

        $middleware->redirectGuestsTo(fn () => route('login'));
        $middleware->redirectUsersTo(function (\Illuminate\Http\Request $request) {
            $user = $request->user();

            return $user
                ? app(\App\Services\PostLoginRedirector::class)->homeFor($user)
                : '/';
        });

        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
            'tc' => \App\Http\Middleware\EnsureTc::class,
            'doctor' => \App\Http\Middleware\EnsureDoctor::class,
            'nocache' => \App\Http\Middleware\PreventBrowserCache::class,
        ]);

        // Configure API middleware
        $middleware->api(prepend: [
            \Illuminate\Session\Middleware\StartSession::class,
        ]);

    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
