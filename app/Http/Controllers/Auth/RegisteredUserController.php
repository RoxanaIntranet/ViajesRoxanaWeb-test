<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Jobs\SendWelcomeEmailJob;
use App\Jobs\SendWelcomeWhatsAppJob;
use App\Models\Grupo;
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
    public function create(Request $request): Response
    {
        $groupId = $request->session()->get('registration_group_id');
        $groupCodeVerified = $groupId && Grupo::query()->whereKey($groupId)->exists();

        if (! $groupCodeVerified) {
            $request->session()->forget('registration_group_id');
        }

        return Inertia::render('Auth/Register', [
            'groupCodeVerified' => $groupCodeVerified,
        ]);
    }

    /**
     * Validate the group code before allowing access to registration.
     */
    public function verifyGroupCode(Request $request): RedirectResponse
    {
        $code = trim((string) $request->input('codigo'));
        $group = Grupo::query()->where('codigo', $code)->first();

        if (! $group) {
            throw ValidationException::withMessages([
                'codigo' => 'Código de institución inválido. Verifícalo e inténtalo nuevamente.',
            ]);
        }

        // The group only authorizes this registration session; it is not stored on the user.
        $request->session()->put('registration_group_id', $group->id);

        return redirect()->route('register');
    }

    /**
     * Validate step-1 fields (including uniqueness) without creating the account.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function checkStep1(Request $request): RedirectResponse
    {
        $this->ensureRegistrationGroup($request);
        $this->validateStep1($request);

        return redirect()->route('register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $this->ensureRegistrationGroup($request);
        $this->validateStep1($request);

        $request->validate([
            'password' => ['required', 'confirmed', 'string', 'min:8', 'regex:/[A-Z]/', 'regex:/\d/'],
            'privacy_policy_accepted' => ['accepted'],
            'terms_accepted' => ['accepted'],
            'marketing_accepted' => ['boolean'],
        ], [
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.regex' => 'La contraseña debe incluir al menos una letra mayúscula y un número.',
        ]);

        $fullPhone = $this->fullPhoneFrom($request);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'phone' => $fullPhone,
            'tipo_doc' => $request->tipo_doc,
            'dni' => $request->dni,
            'parentesco' => $request->parentesco,
            'fecha_nacimiento' => $request->fecha_nacimiento,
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
        $request->session()->forget('registration_group_id');
        Inertia::clearHistory();

        // Mensaje para toast en Welcome (tras la transición de pantalla)
        $toastText = 'Ya puedes iniciar sesión con tu correo y contraseña.';
        if ($user->marketing_accepted) {
            $toastText .= ' También recibirás nuestras promociones y novedades.';
        }

        // Tras el registro, abrir en home el flujo de registrar al primer hijo
        return redirect()->to('/?registrar_hijo=1')->with('registration_toast', [
            'title' => '¡Cuenta creada con éxito!',
            'text' => $toastText,
        ]);
    }

    /**
     * The group code session is required both to show the wizard and to create the account.
     */
    private function ensureRegistrationGroup(Request $request): void
    {
        $groupId = $request->session()->get('registration_group_id');
        if (! $groupId || ! Grupo::query()->whereKey($groupId)->exists()) {
            throw ValidationException::withMessages([
                'codigo' => 'Código de institución inválido. Verifícalo e inténtalo nuevamente.',
            ]);
        }
    }

    /**
     * Shared step-1 rules: format plus unique email, DNI and full phone.
     * Used on Continuar and again on Crear cuenta (source of truth).
     */
    private function validateStep1(Request $request): void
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
            'fecha_nacimiento' => ['required', 'date', 'before:today', 'after:1900-01-01'],
        ], [
            'dni.regex' => $tipoDoc === 1
                ? 'El documento solo debe contener números.'
                : 'El documento solo debe contener letras y números.',
            'fecha_nacimiento.before' => 'La fecha de nacimiento debe ser anterior a hoy.',
            'fecha_nacimiento.after' => 'La fecha de nacimiento no es válida.',
        ]);

        $fullPhone = $this->fullPhoneFrom($request);

        if (User::existsWithFullPhone($fullPhone)) {
            throw ValidationException::withMessages([
                'phone' => __('validation.unique', ['attribute' => __('validation.attributes.phone')]),
            ]);
        }
    }

    private function fullPhoneFrom(Request $request): string
    {
        return preg_replace('/\D/', '', $request->phone_country_code)
            .preg_replace('/\D/', '', $request->phone);
    }
}