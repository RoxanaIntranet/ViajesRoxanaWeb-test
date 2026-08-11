<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Jobs\SendWelcomeEmailJob;
use App\Jobs\SendWelcomeWhatsAppJob;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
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
        $tipoDoc = (int) $request->input('tipo_doc');

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'phone_country_code' => ['required', 'regex:/^\d{1,4}$/'],
            'phone' => ['required', 'regex:/^\d{6,15}$/'],
            'tipo_doc' => ['required', 'integer', 'in:1,2,3'],
            'dni' => [
                'required',
                'max:20',
                'unique:'.User::class,
                $tipoDoc === 1 ? 'regex:/^\d+$/' : 'regex:/^[A-Za-z0-9]+$/',
            ],
            'parentesco' => ['required', 'integer', 'in:1,2,3,4,5,6,7,8'],
            'password' => ['required', 'confirmed', 'string', 'min:8', 'regex:/[A-Z]/', 'regex:/\d/'],
            'privacy_policy_accepted' => ['accepted'],
            'terms_accepted' => ['accepted'],
            'marketing_accepted' => ['boolean'],
        ], [
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.regex' => 'La contraseña debe incluir al menos una letra mayúscula y un número.',
            'dni.regex' => $tipoDoc === 1
                ? 'El documento solo debe contener números.'
                : 'El documento solo debe contener letras y números.',
        ]);

        $fullPhone = preg_replace('/\D/', '', $request->phone_country_code)
            .preg_replace('/\D/', '', $request->phone);

        if (User::where('phone', $fullPhone)->exists()) {
            throw ValidationException::withMessages([
                'phone' => __('validation.unique', ['attribute' => __('validation.attributes.phone')]),
            ]);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'phone' => $fullPhone,
            'tipo_doc' => $request->tipo_doc,
            'dni' => $request->dni,
            'parentesco' => $request->parentesco,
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

        // WhatsApp en segundo plano: no bloquea el registro si falla el encolado o el envío.
        try {
            SendWelcomeWhatsAppJob::dispatch($user);
        } catch (\Throwable $exception) {
            Log::error('No se pudo encolar WhatsApp de bienvenida tras el registro.', [
                'user_id' => $user->id,
                'phone' => $user->phone,
                'error' => $exception->getMessage(),
            ]);
        }

        Auth::login($user);

        // Mensaje para toast en Welcome (tras la transición de pantalla)
        $toastText = 'Ya puedes iniciar sesión con tu correo y contraseña,';
        if ($user->marketing_accepted) {
            $toastText .= ' También recibirás nuestras promociones y novedades.';
        }

        // Tras el registro, abrir en home el flujo de registrar al primer hijo
        return redirect()->to('/?registrar_hijo=1')->with('registration_toast', [
            'title' => '¡Cuenta creada con éxito!',
            'text' => $toastText,
        ]);
    }
}