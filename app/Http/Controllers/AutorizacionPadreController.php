<?php

namespace App\Http\Controllers;

use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use App\Services\AutorizacionOtpService;
use App\Services\AutorizacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AutorizacionPadreController extends Controller
{
    public function __construct(
        private readonly AutorizacionService $autorizaciones,
        private readonly AutorizacionOtpService $otp,
    ) {}

    public function show(Request $request, AutorizacionRespuesta $respuesta): Response
    {
        $this->autorizar($request, $respuesta);

        if ($respuesta->autorizacion->estado === Autorizacion::BORRADOR) {
            abort(404);
        }

        return Inertia::render('Autorizaciones/Responder', [
            'autorizacion' => $this->autorizaciones->presentarPadre($respuesta, $request->user()),
        ]);
    }

    public function codigo(Request $request, AutorizacionRespuesta $respuesta): JsonResponse
    {
        $this->autorizar($request, $respuesta);

        $datos = $request->validate([
            'channel' => ['required', 'in:whatsapp,email'],
        ]);

        $motivo = $this->autorizaciones->motivoBloqueo($respuesta);

        if ($motivo !== null) {
            throw ValidationException::withMessages([
                'channel' => $this->autorizaciones->mensajeBloqueo($motivo),
            ]);
        }

        try {
            $resultado = $this->otp->issueAndSend($request->user(), $respuesta, $datos['channel']);
        } catch (RuntimeException $exception) {
            throw ValidationException::withMessages([
                'channel' => $exception->getMessage(),
            ]);
        }

        return response()->json($resultado);
    }

    public function confirmar(Request $request, AutorizacionRespuesta $respuesta): SymfonyResponse
    {
        $this->autorizar($request, $respuesta);

        $respuesta->loadMissing('version');
        $frases = Autorizacion::frases(
            $respuesta->version?->finalidad,
            filled($respuesta->version?->anexo_sha256)
        );

        $eliminaCuenta = $respuesta->version?->finalidad === Autorizacion::ELIMINAR_CUENTA;

        $datos = $request->validate([
            // Eliminar cuenta solo se acepta. No hay un "no" que guardar.
            'decision' => ['required', $eliminaCuenta ? 'in:autorizado' : 'in:autorizado,no_autorizado'],
            'code' => ['required', 'digits:6'],
            'leyo' => ['accepted'],
            // Si la pantalla que tiene abierta no trae la frase vigente, no se guarda.
            'declaracion' => ['required', Rule::in([$frases['declaracion']])],
            'casilla' => ['required', Rule::in([$frases['casilla']])],
        ], [
            'decision.required' => $frases['elige'],
            'decision.in' => $frases['elige'],
            'code.required' => 'Escribe el código de 6 números.',
            'code.digits' => 'El código tiene 6 números.',
            'leyo.accepted' => 'Marca que leíste antes de responder.',
            'declaracion.in' => 'La pantalla cambió. Vuelve a leer y responde otra vez.',
            'casilla.in' => 'La pantalla cambió. Vuelve a leer y responde otra vez.',
        ]);

        $efecto = $this->autorizaciones->confirmar(
            $request->user(),
            $respuesta,
            $datos['decision'],
            $datos['code'],
            (string) $request->ip(),
            $request->userAgent()
        );

        if ($efecto === 'eliminada') {
            // La cuenta ya no existe. Si logout guarda el usuario en memoria, lo volvería a crear.
            $request->setUserResolver(static fn () => null);
            Auth::guard('web')->forgetUser();
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            $request->session()->flash('cuenta_eliminada', true);
            Inertia::clearHistory();

            return Inertia::location(route('login'));
        }

        $respuesta->refresh();

        // El inicio dispara la descarga. La ruta del PDF sigue comprobando que este padre sea el del alumno.
        $vuelta = redirect('/')->with('success', $frases['guardado']);

        if ($respuesta->pdf_path) {
            $vuelta->with('comprobante_url', route('mis-autorizaciones.comprobante', $respuesta));
        }

        return $vuelta;
    }

    public function comprobante(Request $request, AutorizacionRespuesta $respuesta): StreamedResponse
    {
        $user = $request->user();

        if (! $user->is_admin && ! $this->autorizaciones->perteneceAlPadre($respuesta, $user)) {
            abort(403);
        }

        if ($respuesta->estado === AutorizacionRespuesta::PENDIENTE) {
            abort(404);
        }

        $path = $this->autorizaciones->asegurarPdf($respuesta);

        return Storage::disk('local')->download($path, 'comprobante-'.$respuesta->codigo.'.pdf');
    }

    public function anexo(Request $request, AutorizacionRespuesta $respuesta): StreamedResponse
    {
        $this->autorizar($request, $respuesta);
        $respuesta->loadMissing('version');
        $path = $respuesta->version?->anexo_path;

        if (! $path || ! Storage::disk('local')->exists($path)) {
            abort(404);
        }

        // La primera apertura queda fechada. Confirmar sin este registro no se guarda.
        if ($respuesta->anexo_visto_at === null && $respuesta->estado === AutorizacionRespuesta::PENDIENTE) {
            $respuesta->anexo_visto_at = now();
            $respuesta->save();
        }

        return Storage::disk('local')->response(
            $path,
            Autorizacion::nombreAnexoDescarga($respuesta->version->anexo_nombre)
        );
    }

    private function autorizar(Request $request, AutorizacionRespuesta $respuesta): void
    {
        if (! $this->autorizaciones->perteneceAlPadre($respuesta, $request->user())) {
            abort(403);
        }
    }
}
