<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Request;

class PostLoginRedirector
{
    public function destination(Request $request, User $user): string
    {
        if ($user->is_admin) {
            return $request->session()->pull(
                'url.intended',
                route('dashboard', absolute: false)
            );
        }

        if ((int) $user->rol === 3) {
            return $this->roleDestination($request, '/dashboard-tc', 'dashboard-tc');
        }

        if ((int) $user->rol === 4) {
            return $this->roleDestination($request, '/dashboard-doctor', 'dashboard-doctor');
        }

        return '/';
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
