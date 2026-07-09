<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <!-- evitar que los motores de búsqueda indexen la aplicación en entornos de desarrollo -->
        @if (app()->environment('production'))
            <meta name="robots" content="noindex, nofollow">
        @endif
        <!--  -->
        <title inertia>{{ config('app.name', 'Viajes Roxana') }}</title>

        {{-- Icono de la pestaña del navegador (favicon) --}}
        <link rel="icon" type="image/png" href="/imgs/logo-viajesroxana-min.png">
        <link rel="apple-touch-icon" href="/imgs/logo-viajesroxana-min.png">

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=figtree:400,500,600&display=swap" rel="stylesheet" />

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.jsx', "resources/js/Pages/{$page['component']}.jsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
