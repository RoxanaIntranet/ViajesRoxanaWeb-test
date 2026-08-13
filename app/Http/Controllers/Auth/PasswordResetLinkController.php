<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetLinkController extends Controller
{
    /**
     * Configuración del broker de restablecimiento (expire, throttle).
     */
    private function passwordBrokerConfig(): array
    {
        $broker = config('auth.defaults.passwords');

        return config("auth.passwords.{$broker}");
    }

    /**
     * Display the password reset link request view.
     */
    public function create(): Response
    {
        $brokerConfig = $this->passwordBrokerConfig();

        return Inertia::render('Auth/ForgotPassword', [
            'status' => session('status'),
            'sentEmail' => session('sentEmail'),
            'expireMinutes' => $brokerConfig['expire'],
            'resendThrottleSeconds' => $brokerConfig['throttle'],
        ]);
    }

    /**
     * Handle an incoming password reset link request.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'email' => 'required|email',
        ]);

        // We will send the password reset link to this user. Once we have attempted
        // to send the link, we will examine the response then see the message we
        // need to show to the user. Finally, we'll send out a proper response.
        $status = Password::sendResetLink(
            $request->only('email')
        );

        if ($status == Password::RESET_LINK_SENT) {
            return back()->with([
                'status' => __($status),
                'sentEmail' => $request->email,
            ]);
        }

        // Mantener la pantalla de éxito si el usuario reenvía antes del throttle.
        if ($status == Password::RESET_THROTTLED) {
            return back()
                ->with([
                    'status' => session('status', __('passwords.sent')),
                    'sentEmail' => $request->email,
                ])
                ->withErrors([
                    'email' => trans($status),
                ]);
        }

        // Misma respuesta de éxito si el correo no existe: evita enumerar cuentas.
        return back()->with([
            'status' => __('passwords.sent'),
            'sentEmail' => $request->email,
        ]);
    }
}
