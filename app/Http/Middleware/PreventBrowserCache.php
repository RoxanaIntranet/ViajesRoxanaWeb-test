<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Evita que el navegador (bfcache) reutilice HTML de login o de páginas privadas.
 * Tras iniciar o cerrar sesión, "Atrás" vuelve a pedir la URL al servidor
 * y auth/guest pueden redirigir en lugar de mostrar contenido cacheado.
 */
class PreventBrowserCache
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
        $response->headers->set('Pragma', 'no-cache');
        $response->headers->set('Expires', '0');

        return $response;
    }
}
