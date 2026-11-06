<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Services\PostLoginRedirector;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class AuthenticatedSessionController extends Controller
{
    public function __construct(
        private readonly PostLoginRedirector $postLoginRedirector
    ) {}

    /**
     * Display the login view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/Login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => session('status'),
            'cuentaEliminada' => (bool) session('cuenta_eliminada'),
        ]);
    }

    /**
     * Handle an incoming authentication request.
     *
     * Auth::attempt sustituye al usuario de la sesión si ya había uno.
     * No cerramos sesión antes: un intento fallido debe dejar al usuario actual.
     */
    public function store(LoginRequest $request): RedirectResponse
    {
        $request->authenticate();

        $request->session()->regenerate();
        Inertia::clearHistory();

        return redirect()->to(
            $this->postLoginRedirector->destination($request, $request->user())
        );
    }

    /**
     * Destroy an authenticated session.
     *
     * Inertia::location fuerza recarga completa para que "Atrás" no restaure
     * páginas privadas desde el historial del cliente.
     */
    public function destroy(Request $request): SymfonyResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        Inertia::clearHistory();

        return Inertia::location(route('login'));
    }
}
