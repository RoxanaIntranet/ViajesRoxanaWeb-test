<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Inertia\Inertia;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $query = User::query()->withCount(['hijos', 'inscripciones']);

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('dni', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('created_at', 'desc')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Users/Index', [
            'users' => $users,
            'filters' => $request->only(['search']),
            'authUserId' => Auth::id(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules());

        $validated['password'] = Hash::make($validated['password']);
        $validated = $this->normalizeBooleans($request, $validated);

        User::create($validated);

        return Redirect::route('users.index')
            ->with('success', 'Usuario creado exitosamente.');
    }

    public function update(Request $request, User $user)
    {
        $keepsAdminAccess = (int) $request->input('rol') === 2 || $request->boolean('is_admin');

        if ($user->id === Auth::id() && !$keepsAdminAccess) {
            return Redirect::back()
                ->with('error', 'No puedes quitarte el permiso de administrador a ti mismo.');
        }

        $validated = $request->validate($this->rules($user));
        $validated = $this->normalizeBooleans($request, $validated);

        if (!empty($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        } else {
            unset($validated['password']);
        }

        if ($user->email !== $validated['email']) {
            $validated['email_verified_at'] = null;
        }

        $user->update($validated);

        return Redirect::route('users.index')
            ->with('success', 'Usuario actualizado exitosamente.');
    }

    public function destroy(User $user)
    {
        if ($user->id === Auth::id()) {
            return Redirect::back()
                ->with('error', 'No puedes eliminarte a ti mismo.');
        }

        $user->delete();

        return Redirect::route('users.index')
            ->with('success', 'Usuario eliminado exitosamente.');
    }

    private function rules(?User $user = null): array
    {
        $userId = $user?->id;

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($userId),
            ],
            'phone' => [
                'required',
                'regex:/^\d{9}$/',
                Rule::unique(User::class)->ignore($userId),
            ],
            'tipo_doc' => ['required', 'integer', 'in:1,2,3'],
            'dni' => [
                'required',
                'regex:/^\d+$/',
                'max:25',
                Rule::unique(User::class)->ignore($userId),
            ],
            'password' => [
                $user ? 'nullable' : 'required',
                'confirmed',
                Rules\Password::defaults(),
            ],
            'is_admin' => ['boolean'],
            'rol' => ['required', 'integer', Rule::in([1, 2, 3, 4])],
            'estado' => ['boolean'],
            'privacy_policy_accepted' => ['boolean'],
            'terms_accepted' => ['boolean'],
            'marketing_accepted' => ['boolean'],
        ];
    }

    private function normalizeBooleans(Request $request, array $validated): array
    {
        // Los checkboxes no siempre viajan en el request; boolean() fija valores previsibles.
        $validated['is_admin'] = (int) $validated['rol'] === 2;
        $validated['estado'] = $request->boolean('estado');
        $validated['privacy_policy_accepted'] = $request->boolean('privacy_policy_accepted');
        $validated['terms_accepted'] = $request->boolean('terms_accepted');
        $validated['marketing_accepted'] = $request->boolean('marketing_accepted');

        return $validated;
    }
}
