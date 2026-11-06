<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LoginOtpService;
use App\Services\PostLoginRedirector;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class LoginOtpController extends Controller
{
    private const SESSION_USER_KEY = 'login_otp_user_id';

    public function __construct(
        private readonly LoginOtpService $loginOtpService,
        private readonly PostLoginRedirector $postLoginRedirector
    ) {}

    public function channels(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
        ]);

        $email = Str::lower(trim($validated['email']));
        $this->ensureLookupIsNotRateLimited($request, $email);

        $user = User::query()
            ->where('email', $email)
            ->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'email' => trans('auth.not_found'),
            ]);
        }

        // Una cuenta desactivada existe, pero no puede pedir un código.
        // El mensaje sigue siendo genérico para no revelar que está inactiva.
        if (! $user->estado) {
            throw ValidationException::withMessages([
                'email' => 'No pudimos continuar con los datos ingresados.',
            ]);
        }

        $request->session()->put(self::SESSION_USER_KEY, $user->id);

        return response()->json([
            'email' => $this->loginOtpService->maskEmail($user->email),
            'whatsapp' => $user->phone
                ? $this->loginOtpService->maskPhone($user->phone)
                : null,
        ]);
    }

    public function send(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel' => ['required', Rule::in(['email', 'whatsapp'])],
        ]);

        $user = $this->stagedActiveUser($request);

        if (! $user) {
            return response()->json([
                'message' => 'Vuelve a ingresar tu correo para solicitar un código.',
            ], 422);
        }

        if ($validated['channel'] === 'whatsapp' && ! $user->phone) {
            return response()->json([
                'message' => 'Esta cuenta no tiene un número de WhatsApp disponible.',
            ], 422);
        }

        $rateLimitKey = $this->sendRateLimitKey($request, $user);

        if (RateLimiter::tooManyAttempts($rateLimitKey, 1)) {
            return response()->json([
                'message' => 'Espera antes de solicitar un nuevo código.',
                'retry_after' => RateLimiter::availableIn($rateLimitKey),
            ], 429);
        }

        // Se registra antes de contactar al proveedor para evitar reintentos que generen spam.
        RateLimiter::hit($rateLimitKey, LoginOtpService::RESEND_AFTER_SECONDS);

        try {
            $result = $this->loginOtpService->issueAndSend($user, $validated['channel']);
        } catch (\RuntimeException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 503);
        }

        return response()->json([
            ...$result,
            'channel' => $validated['channel'],
            'resend_after' => LoginOtpService::RESEND_AFTER_SECONDS,
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6', 'regex:/^\d{6}$/'],
        ]);

        $user = $this->stagedActiveUser($request);

        if (! $user) {
            return response()->json([
                'status' => 'missing',
                'message' => 'Solicita un nuevo código para continuar.',
            ], 422);
        }

        $result = $this->loginOtpService->verify($user, $validated['code']);

        if ($result['status'] !== 'verified') {
            return $this->verificationError($result);
        }

        Auth::guard('web')->login($user);
        $request->session()->forget(self::SESSION_USER_KEY);
        $request->session()->regenerate();
        Inertia::clearHistory();

        return response()->json([
            'status' => 'verified',
            'message' => 'Código verificado correctamente.',
            'redirect' => $this->postLoginRedirector->destination($request, $user),
        ]);
    }

    private function stagedActiveUser(Request $request): ?User
    {
        return User::query()
            ->whereKey($request->session()->get(self::SESSION_USER_KEY))
            ->where('estado', true)
            ->first();
    }

    private function verificationError(array $result): JsonResponse
    {
        return match ($result['status']) {
            'expired' => response()->json([
                'status' => 'expired',
                'message' => 'El código expiró. Solicita uno nuevo.',
            ], 410),
            'exhausted' => response()->json([
                'status' => 'exhausted',
                'message' => 'Alcanzaste el máximo de 5 intentos. Solicita un nuevo código.',
                'attempts_remaining' => 0,
            ], 422),
            'incorrect' => response()->json([
                'status' => 'incorrect',
                'message' => 'El código es incorrecto.',
                'attempts_remaining' => $result['attempts_remaining'],
            ], 422),
            default => response()->json([
                'status' => 'missing',
                'message' => 'El código ya no es válido. Solicita uno nuevo.',
            ], 422),
        };
    }

    private function ensureLookupIsNotRateLimited(Request $request, string $email): void
    {
        $key = 'login-otp-lookup|'.$email.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 10)) {
            throw ValidationException::withMessages([
                'email' => 'Demasiadas solicitudes. Inténtalo nuevamente en un minuto.',
            ]);
        }

        RateLimiter::hit($key, 60);
    }

    private function sendRateLimitKey(Request $request, User $user): string
    {
        return 'login-otp-send|'.$user->id.'|'.$request->ip();
    }
}
