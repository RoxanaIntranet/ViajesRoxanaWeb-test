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
        $middleware->web(append: [
            \Illuminate\Session\Middleware\StartSession::class,
            \App\Http\Middleware\PreventSearchIndexing::class,
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
        ]);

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

        // Disable CSRF verification for all routes
        // $middleware->validateCsrfTokens(except: [
        //     '*',
        // ]);

        
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
