<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Request;

class PostLoginRedirector
{
    /**
     * Destino estable por rol. Lo usa el middleware guest cuando alguien
     * ya autenticado intenta abrir /login o recuperación de contraseña.
     */
    public function homeFor(User $user): string
    {
        if ($user->is_admin) {
            return route('dashboard', absolute: false);
        }

        if ($user->isEncargado()) { return route('dashboard-encargado', absolute: false); }
        if ((int) $user->rol === 3) {
            return route('dashboard-tc', absolute: false);
        }

        if ((int) $user->rol === 4) {
            return route('dashboard-doctor', absolute: false);
        }

        return '/';
    }

    public function destination(Request $request, User $user): string
    {
        if ($user->is_admin) {
            return $request->session()->pull('url.intended', $this->homeFor($user));
        }

        if ($user->isEncargado()) { return route('dashboard-encargado', absolute: false); }
        if ((int) $user->rol === 3) {
            return $this->roleDestination($request, '/dashboard-tc', 'dashboard-tc');
        }

        if ((int) $user->rol === 4) {
            return $this->roleDestination($request, '/dashboard-doctor', 'dashboard-doctor');
        }

        return $this->homeFor($user);
    }

    private function roleDestination(Request $request, string $allowedPathPrefix, string $defaultRoute): string
    {
        $intended = $request->session()->pull('url.intended');
        $path = parse_url($intended ?? '', PHP_URL_PATH) ?? '';

        if ($intended && str_starts_with($path, $allowedPathPrefix)) {
            return $intended;
        }

        return route($defaultRoute, absolute: false);
    }
}
