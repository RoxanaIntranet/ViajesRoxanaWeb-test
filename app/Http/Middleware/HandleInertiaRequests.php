<?php

namespace App\Http\Middleware;

use App\Models\Notificacion;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if ($user && $user->estado === false) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login');
        }

        return parent::handle($request, $next);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            // Flash de sesión para toasts / mensajes en páginas Inertia
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'message' => fn () => $request->session()->get('message'),
                'hijo' => fn () => $request->session()->get('hijo'),
                'registration_toast' => fn () => $request->session()->get('registration_toast'),
                'comprobante_url' => fn () => $request->session()->get('comprobante_url'),
            ],
            'notificaciones' => fn () => $this->notificacionesRecientes($request),
            // Número para wa.me; null oculta el botón flotante en el cliente.
            'whatsapp_contact_phone' => $this->whatsappContactPhone(),
        ];
    }

    /**
     * Dígitos del WhatsApp de soporte (código de país + número). Vacío → null.
     */
    private function whatsappContactPhone(): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) config('services.whatsapp.contact_phone'));

        return $digits !== '' ? $digits : null;
    }

    private function notificacionesRecientes(Request $request): array
    {
        $user = $request->user();

        if (!$user?->is_admin) {
            return ['items' => [], 'pendientes' => 0];
        }

        $items = Notificacion::query()
            ->with('hijo:id,nombres')
            ->latest()
            ->limit(15)
            ->get(['id', 'hijo_id', 'mensaje', 'estado', 'created_at'])
            ->map(fn (Notificacion $notificacion) => [
                'id' => $notificacion->id,
                'mensaje' => $notificacion->mensaje,
                'estado' => $notificacion->estado,
                'created_at' => $notificacion->created_at?->format('Y-m-d H:i'),
                'hijo_nombre' => $notificacion->hijo?->nombres,
            ])
            ->values()
            ->all();

        return [
            'items' => $items,
            'pendientes' => Notificacion::query()->where('estado', 'pendiente')->count(),
        ];
    }
}
