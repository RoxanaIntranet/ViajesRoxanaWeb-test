<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    /**
     * Display the login view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/Login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => session('status'),
        ]);
    }

    /**
     * Handle an incoming authentication request.
     */
    public function store(LoginRequest $request): RedirectResponse
    {
        $request->authenticate();

        $request->session()->regenerate();

        $user = $request->user();

        if ($user?->is_admin) {
            return redirect()->intended(route('dashboard', absolute: false));
        }

        if ((int) $user?->rol === 3) {
            // Evita redirigir a rutas admin guardadas en sesión (p. ej. /dashboard).
            return $this->redirectForRole($request, '/dashboard-tc', 'dashboard-tc');
        }

        if ((int) $user?->rol === 4) {
            return $this->redirectForRole($request, '/dashboard-doctor', 'dashboard-doctor');
        }

        return redirect()->to('/');
    }

    /**
     * Redirige al dashboard del rol o a una URL previa solo si pertenece a ese rol.
     */
    private function redirectForRole(Request $request, string $allowedPathPrefix, string $defaultRoute): RedirectResponse
    {
        $intended = $request->session()->pull('url.intended');
        $path = parse_url($intended ?? '', PHP_URL_PATH) ?? '';

        if ($intended && str_starts_with($path, $allowedPathPrefix)) {
            return redirect()->to($intended);
        }

        return redirect()->route($defaultRoute);
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();

        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
