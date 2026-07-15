<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Jobs\SendWelcomeEmailJob;
use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rules;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Display the registration view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/Register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'phone' => ['required', 'regex:/^\d{9}$/', 'unique:'.User::class],
            'tipo_doc' => ['required', 'integer', 'in:1,2,3'],
            'dni' => ['required', 'regex:/^\d+$/', 'max:25', 'unique:'.User::class],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            'privacy_policy_accepted' => ['accepted'],
            'terms_accepted' => ['accepted'],
            'marketing_accepted' => ['boolean'],
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'phone' => $request->phone,
            'tipo_doc' => $request->tipo_doc,
            'dni' => $request->dni,
            'password' => Hash::make($request->password),
            'privacy_policy_accepted' => $request->boolean('privacy_policy_accepted'),
            'terms_accepted' => $request->boolean('terms_accepted'),
            'marketing_accepted' => $request->boolean('marketing_accepted'),
        ]);

        event(new Registered($user));

        try {
            SendWelcomeEmailJob::dispatch($user);
        } catch (\Throwable $exception) {
            Log::error('No se pudo encolar el correo de bienvenida tras el registro.', [
                'user_id' => $user->id,
                'email' => $user->email,
                'error' => $exception->getMessage(),
            ]);
        }

        // Aviso por WhatsApp: no bloquea el registro si falla el envío.
        try {
            WhatsAppService::enviarWhatsApp($user->phone, $user->email, $request->password);
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar WhatsApp de bienvenida tras el registro.', [
                'user_id' => $user->id,
                'phone' => $user->phone,
                'error' => $exception->getMessage(),
            ]);
        }

        Auth::login($user);

        if ($user->is_admin) {
            return redirect(route('dashboard', absolute: false));
        }

        return redirect()->to('/');
    }
}