<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Inertia\Inertia;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $query = User::query()->withCount(['hijos', 'inscripciones']);

        if ($request->filled('rol') && array_key_exists((int) $request->rol, User::ROLES)) {
            $query->where('rol', (int) $request->rol);
        }

        // "0" (inactivo) también es un filtro válido; filled() lo acepta porque no es string vacío.
        if ($request->has('estado') && in_array((string) $request->estado, ['0', '1'], true)) {
            $query->where('estado', (int) $request->estado === 1);
        }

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
            'filters' => $request->only(['search', 'rol', 'estado']),
            'authUserId' => Auth::id(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate(
            $this->rules(),
            $this->validationMessages(),
            $this->validationAttributes()
        );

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

        $validated = $request->validate(
            $this->rules($user),
            $this->validationMessages(),
            $this->validationAttributes()
        );
        $validated = $this->normalizeBooleans($request, $validated);

        if (!empty($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        } else {
            unset($validated['password']);
        }

        if ($user->email !== $validated['email']) {
            $validated['email_verified_at'] = null;
        }

        $deactivating = $user->estado && ! $validated['estado'];

        $user->update($validated);

        if ($deactivating) {
            $user->setRememberToken(Str::random(60));
            $user->save();
        }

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
                'string',
                'max:30',
                Rule::unique(User::class)->ignore($userId),
            ],
            'tipo_doc' => ['required', 'integer', 'in:1,2,3'],
            'dni' => [
                'required',
                'string',
                'max:20',
                Rule::unique(User::class)->ignore($userId),
            ],
            'password' => [
                $user ? 'nullable' : 'required',
                'confirmed',
                Rules\Password::defaults(),
            ],
            'is_admin' => ['boolean'],
            'rol' => ['required', 'integer', Rule::in(array_keys(User::ROLES))],
            'estado' => ['boolean'],
            'privacy_policy_accepted' => ['boolean'],
            'terms_accepted' => ['boolean'],
            'marketing_accepted' => ['boolean'],
        ];
    }

    private function validationMessages(): array
    {
        return [
            'name.required' => 'El nombre es obligatorio.',
            'name.max' => 'El nombre no puede tener más de 255 caracteres.',
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.email' => 'El correo electrónico debe tener un formato válido.',
            'email.unique' => 'Este correo electrónico ya está registrado.',
            'phone.required' => 'El teléfono es obligatorio.',
            'phone.max' => 'El teléfono no puede tener más de 30 caracteres.',
            'phone.unique' => 'Este teléfono ya está registrado.',
            'tipo_doc.required' => 'El tipo de documento es obligatorio.',
            'tipo_doc.in' => 'El tipo de documento seleccionado no es válido.',
            'dni.required' => 'El número de documento es obligatorio.',
            'dni.max' => 'El número de documento no puede tener más de 20 caracteres.',
            'dni.unique' => 'Este número de documento ya está registrado.',
            'password.required' => 'La contraseña es obligatoria.',
            'password.confirmed' => 'La confirmación de contraseña no coincide.',
            'password.min' => 'La contraseña debe tener al menos :min caracteres.',
            'rol.required' => 'El rol es obligatorio.',
            'rol.in' => 'El rol seleccionado no es válido.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'name' => 'nombre',
            'email' => 'correo electrónico',
            'phone' => 'teléfono',
            'tipo_doc' => 'tipo de documento',
            'dni' => 'número de documento',
            'password' => 'contraseña',
            'rol' => 'rol',
            'estado' => 'estado',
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
