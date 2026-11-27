<?php

namespace App\Services;

use App\Models\Equipaje;
use App\Models\Participante;
use Illuminate\Support\Facades\Log;

class WhatsAppService
{
    /** Tope del texto libre de seguimiento (itinerario, trazabilidad y ficha NFC). */
    public const LIMITE_MENSAJE_SEGUIMIENTO = 1500;

    /**
     * Mensaje de bienvenida al crear cuenta (registro o inscripción).
     */
    public static function enviarWhatsApp($phone, $name)
    {
        $primerNombre = self::primerNombreDe($name);

        $mensaje = "✅ *¡Hola, {$primerNombre}! Tu cuenta fue creada correctamente.*\n\n";
        $mensaje .= "Tu registro en *Viajes Roxana* ya está confirmado.\n\n";
        $mensaje .= "👉 *Continúa en la pantalla donde estás* para vincular a tu hijo(a) y completar el registro.\n\n";
        $mensaje .= '🔐 *Tu información está protegida.*';

        return self::enviarTexto($phone, $mensaje, 'bienvenida', [
            'name' => $name,
        ]);
    }

    /**
     * Aviso al padre cuando vincula un estudiante a su cuenta.
     */
    public static function enviarVinculacionHijo(string $phone, string $url, string $nombrePadre, string $nombreHijo): bool
    {
        $primerNombre = self::primerNombreDe($nombrePadre);
        $mensaje = "✅ *¡Vinculación realizada correctamente!*\n\n";
        $mensaje .= "Hola, {$primerNombre} 👋\n\n";
        $mensaje .= "*{$nombreHijo}* ya se encuentra vinculado a tu cuenta de *Viajes Roxana*.\n\n";
        $mensaje .= "Desde tu cuenta podrás consultar la información de su viaje, comunicados, itinerario y seguimiento cuando se encuentre habilitado.\n\n";
        $mensaje .= "🔗 *Ingresa a tu cuenta:*\n";
        $mensaje .= "{$url}\n\n";
        $mensaje .= '🛡️ *Tecnología y acompañamiento para viajar con mayor tranquilidad.*';

        return self::enviarTexto($phone, $mensaje, 'vinculacion-hijo');
    }

    /**
     * Aviso al padre cuando las 3 fichas del hijo quedan al 100%.
     * Si hay PDF, el texto va como pie del documento. Si el archivo falla, se envía solo el texto.
     */
    public static function enviarFichasCompletas(
        string $phone,
        string $nombrePadre,
        string $nombreHijo,
        ?string $pdf = null,
        ?string $filename = null,
    ): bool {
        $primerNombre = self::primerNombreDe($nombrePadre);

        $mensaje = "✅ Hola, {$primerNombre}. Completaste las fichas de *{$nombreHijo}*.\n\n";
        $mensaje .= 'El equipo ya tiene su información.';

        if (is_string($pdf) && $pdf !== '' && ! empty(config('services.whatsapp.token'))) {
            $conPdf = $mensaje."\n\nAdjuntamos el PDF con los datos personales, la ficha médica y la ficha nutricional.";
            $enviado = self::enviarDocumento(
                $phone,
                $conPdf,
                $pdf,
                $filename ?: 'fichas.pdf',
                'fichas-completas'
            );

            if ($enviado) {
                return true;
            }

            Log::warning('PDF de fichas no enviado; se intenta solo el texto.', [
                'contexto' => 'fichas-completas',
                'phone' => $phone,
                'filename' => $filename,
            ]);
        }

        return self::enviarTexto($phone, $mensaje, 'fichas-completas');
    }

    /**
     * Mensaje de restablecimiento de contraseña (misma solicitud que el correo reset-password).
     */
    public static function enviarRestablecerContrasena(string $phone, string $url): bool
    {
        $mensaje = "🔐 Restablece tu contraseña\n\n";
        $mensaje .= "Recibimos una solicitud para cambiar la contraseña de tu cuenta en *Viajes Roxana*.\n\n";
        $mensaje .= "👉 Crea una nueva contraseña aquí:\n";
        $mensaje .= "{$url}\n\n";
        $mensaje .= "⏱️ Por seguridad, este enlace estará disponible por tiempo limitado.\n";
        $mensaje .= 'Si no solicitaste este cambio, puedes ignorar este mensaje.';

        return self::enviarTexto($phone, $mensaje, 'restablecer-contrasena');
    }

    /**
     * Código temporal para iniciar sesión sin contraseña.
     */
    public static function enviarCodigoAcceso(string $phone, string $code, int $expiresInMinutes): bool
    {
        $mensaje = "🔐 Código de acceso - Viajes Roxana\n\n";
        $mensaje .= "Tu código de verificación es:\n";
        $mensaje .= "*{$code}*\n\n";
        $mensaje .= "⏱️ Vence en {$expiresInMinutes} minutos y solo puede usarse una vez.\n";
        $mensaje .= "No compartas este código con nadie.\n\n";
        $mensaje .= 'Si no solicitaste este acceso, ignora este mensaje.';

        // El código no se agrega al contexto de logs.
        return self::enviarTexto($phone, $mensaje, 'login-otp');
    }

    /**
     * Aviso de que falta una autorización. El enlace abre la pantalla del padre.
     */
    public static function enviarAvisoAutorizacion(
        string $phone,
        string $nombrePadre,
        string $nombreHijo,
        string $titulo,
        string $url
    ): bool {
        $primerNombre = self::primerNombreDe($nombrePadre);
        $mensaje = "Hola, {$primerNombre}.\n\n";
        $mensaje .= "Falta tu autorización para que *{$nombreHijo}* participe en: *{$titulo}*.\n\n";
        $mensaje .= "Entra aquí, lee la información y responde sí o no:\n";
        $mensaje .= $url;

        return self::enviarTexto($phone, $mensaje, 'autorizacion-aviso');
    }

    /**
     * Pasos para eliminar la cuenta. El enlace abre la solicitud del padre.
     */
    public static function mensajeAvisoEliminacion(string $url): string
    {
        $mensaje = "🔒 *ELIMINACIÓN DE CUENTA Y DATOS PERSONALES*\n\n";
        $mensaje .= "Estimado padre de familia:\n\n";
        $mensaje .= "Si desea eliminar su cuenta y los datos de su hijo(a) de nuestra plataforma, siga estos pasos:\n\n";
        $mensaje .= "1. Ingrese a su cuenta:\n{$url}\n\n";
        $mensaje .= "2. En la pantalla principal, seleccione \"Solicitud de eliminación de datos\".\n\n";
        $mensaje .= "3. Lea la información, marque la casilla de aceptación y presione \"Sí, aceptar eliminar cuenta\".\n\n";
        $mensaje .= "4. Solicite su código de verificación por WhatsApp o correo electrónico.\n\n";
        $mensaje .= "5. Ingrese el código recibido y presione \"Confirmar eliminación\".\n\n";
        $mensaje .= "✅ *¡Listo!* Su cuenta será eliminada y recibirá un mensaje de confirmación. El sistema lo llevará automáticamente a la pantalla de inicio de sesión.\n\n";
        $mensaje .= "⚠️ *Importante:* Esta acción es definitiva y perderá el acceso a su cuenta.\n\n";
        $mensaje .= 'Viajes Roxana | Siempre Conectados';

        return $mensaje;
    }

    public static function enviarAvisoEliminacion(string $phone, string $url): bool
    {
        return self::enviarTexto($phone, self::mensajeAvisoEliminacion($url), 'eliminacion-cuenta-aviso');
    }

    /**
     * Aviso final, cuando la cuenta ya fue borrada. No incluye datos del hijo.
     */
    public static function mensajeConfirmacionEliminacion(): string
    {
        $mensaje = "✅ Confirmación de eliminación de cuenta\n";
        $mensaje .= "Estimado usuario:\n";
        $mensaje .= "Le confirmamos que su cuenta ha sido eliminada correctamente de nuestra plataforma.\n";
        $mensaje .= "Gracias por haber utilizado nuestros servicios.\n";
        $mensaje .= 'Viajes Roxana | Siempre Conectados';

        return $mensaje;
    }

    public static function enviarConfirmacionEliminacion(string $phone): bool
    {
        return self::enviarTexto($phone, self::mensajeConfirmacionEliminacion(), 'eliminacion-cuenta-confirmacion');
    }

    /**
     * Código para confirmar un sí o un no. No sirve para iniciar sesión.
     */
    public static function enviarCodigoAutorizacion(
        string $phone,
        string $code,
        int $expiresInMinutes,
        string $nombreHijo
    ): bool {
        $mensaje = "🔐 *Código para confirmar tu autorización*\n\n";
        $mensaje .= "🔢 *{$code}*\n\n";
        $mensaje .= "⏳ Vence en *{$expiresInMinutes} minutos* y solo puede usarse una vez.\n\n";
        $mensaje .= "🔒 No compartas este código. Si no lo solicitaste, ignora este mensaje.";

        return self::enviarTexto($phone, $mensaje, 'autorizacion-otp');
    }

    /**
     * Comprobante en PDF. Si el archivo no sale, se envía solo el texto.
     */
    public static function enviarComprobanteAutorizacion(
        string $phone,
        string $nombrePadre,
        string $nombreHijo,
        string $titulo,
        string $respuesta,
        ?string $pdf,
        string $filename
    ): bool {
        $primerNombre = self::primerNombreDe($nombrePadre);
        $mensaje = "Hola, {$primerNombre}. Quedó registrada tu respuesta sobre *{$titulo}* de *{$nombreHijo}*: {$respuesta}.";

        if (is_string($pdf) && $pdf !== '' && ! empty(config('services.whatsapp.token'))) {
            $enviado = self::enviarDocumento(
                $phone,
                $mensaje."\n\nAdjuntamos el comprobante.",
                $pdf,
                $filename,
                'autorizacion-comprobante'
            );

            if ($enviado) {
                return true;
            }

            Log::warning('PDF de autorización no enviado; se intenta solo el texto.', [
                'contexto' => 'autorizacion-comprobante',
                'phone' => $phone,
                'filename' => $filename,
            ]);
        }

        return self::enviarTexto($phone, $mensaje, 'autorizacion-comprobante');
    }

    public static function enviarMensajeTrazabilidad($phone, $mensaje)
    {
        return self::enviarTexto($phone, $mensaje, 'trazabilidad');
    }

    /**
     * Envío desde ficha pública NFC (mensaje manual a padre / emergencia).
     * Se usa un contexto propio para trazabilidad en logs y métricas.
     */
    public static function enviarMensajeFichaPublicaNfc(string $phone, string $mensaje): bool
    {
        return self::enviarTexto($phone, $mensaje, 'ficha-publica-nfc');
    }

    /**
     * Mensaje directo al celular del alumno, sin la plantilla de seguimiento.
     */
    public static function enviarMensajeAlumno(string $phone, string $mensaje): bool
    {
        return self::enviarTexto($phone, $mensaje, 'mensaje-alumno');
    }

    /**
     * Arma el WhatsApp de un parte del viaje.
     * Con plantilla y sin huecos, el texto entra en el molde fijo (saludo, hijo y mapa).
     * Sin plantilla, o si el texto ya trae {padre}, {hijo}, {grupo}, {subgrupo}, {hora} o {mapa},
     * se envía ese texto y solo se rellenan los huecos. Así un comunicado no hereda el molde.
     *
     * $generos son los valores de hijos.genero, en el mismo orden que los nombres.
     * La plantilla dice hija, hijo o hijo(a) según ese dato.
     *
     * @param  list<string|null>  $generos
     */
    public static function armarMensajeSeguimiento(
        string $texto,
        string $nombreDestinatario,
        string $nombresHijos,
        string $grupoNombre,
        string $subgrupoNombre,
        string $urlMapa,
        bool $usarPlantilla = true,
        array $generos = [],
    ): string {
        if ($usarPlantilla && ! self::tieneHuecos($texto)) {
            return self::plantillaSeguimientoViaje(
                $nombreDestinatario,
                $nombresHijos,
                $texto,
                $grupoNombre,
                $urlMapa,
                $generos,
            );
        }

        $hora = now('America/Lima')->format('h:i a');

        return strtr($texto, [
            '{padre}' => self::primerNombreDe($nombreDestinatario),
            '{hijo}' => $nombresHijos,
            '{grupo}' => $grupoNombre,
            '{subgrupo}' => $subgrupoNombre,
            '{hora}' => $hora,
            '{mapa}' => $urlMapa,
        ]);
    }

    /**
     * El mensaje al alumno siempre conserva el texto escrito y únicamente
     * reemplaza los huecos elegidos por el coordinador.
     */
    public static function armarMensajeAlumno(
        string $texto,
        string $nombresAlumnos,
        string $nombrePadre,
        string $grupoNombre,
        string $subgrupoNombre,
        string $urlMapa,
    ): string {
        return strtr($texto, [
            '{padre}' => self::primerNombreDe($nombrePadre),
            '{hijo}' => $nombresAlumnos,
            '{grupo}' => $grupoNombre,
            '{subgrupo}' => $subgrupoNombre,
            '{hora}' => now('America/Lima')->format('h:i a'),
            '{mapa}' => $urlMapa,
        ]);
    }

    /**
     * La plantilla fija siempre incluye el mapa. Si está apagada, o el texto ya
     * trae huecos, el enlace solo hace falta cuando el autor escribió {mapa}.
     */
    public static function requiereEnlaceMapa(string $texto, bool $usarPlantilla = true): bool
    {
        if ($usarPlantilla && ! self::tieneHuecos($texto)) {
            return true;
        }

        return str_contains($texto, '{mapa}');
    }

    public static function tieneHuecos(string $texto): bool
    {
        return (bool) preg_match('/\{(?:padre|hijo|grupo|subgrupo|hora|mapa)\}/', $texto);
    }

    /**
     * Plantilla fija de partes del viaje. La usan los textos sin huecos.
     *
     * @param  list<string|null>  $generos
     */
    public static function plantillaSeguimientoViaje(
        string $nombreDestinatario,
        string $nombresHijos,
        string $descripcion,
        string $grupoNombre,
        string $urlMapa,
        array $generos = [],
    ): string {
        $posesivo = count($generos) > 1 ? 'Sus' : 'Su';
        $etiqueta = self::etiquetaHijo($generos);
        $mensaje = "Hola, *{$nombreDestinatario}* 👋\n\n";
        $mensaje .= "{$posesivo} {$etiqueta} *{$nombresHijos}* {$descripcion}\n\n";
        $mensaje .= "📍 Puedes seguir el recorrido del grupo en tiempo real desde aquí:\n\n";
        $mensaje .= "👉 *SEGUIR EL RECORRIDO*\n";
        $mensaje .= "{$urlMapa}\n\n";
        $mensaje .= "👥 Grupo: {$grupoNombre}\n";
        $mensaje .= "🛡️ *Sistema de Seguridad y Seguimiento*\n";
        $mensaje .= 'Viajes Roxana';

        return $mensaje;
    }

    /**
     * Palabra con la que la plantilla nombra al estudiante.
     * Femenino → hija. Masculino → hijo. Sin género, u otro, → hijo(a).
     * Varios del mismo género van en plural. Si no coinciden, hijos(as).
     *
     * @param  list<string|null>  $generos
     */
    public static function etiquetaHijo(array $generos): string
    {
        $valores = array_map(
            fn ($genero) => strtolower(trim((string) $genero)),
            $generos
        );
        $plural = count($valores) > 1;
        $conocidos = array_values(array_unique(array_filter(
            $valores,
            fn (string $genero) => in_array($genero, [
                Participante::GENERO_FEMENINO,
                Participante::GENERO_MASCULINO,
            ], true)
        )));
        $coinciden = $valores !== []
            && count($conocidos) === 1
            && count(array_filter($valores, fn (string $genero) => $genero === $conocidos[0])) === count($valores);

        if (! $coinciden) {
            return $plural ? 'hijos(as)' : 'hijo(a)';
        }

        if ($conocidos[0] === Participante::GENERO_FEMENINO) {
            return $plural ? 'hijas' : 'hija';
        }

        return $plural ? 'hijos' : 'hijo';
    }

    public static function enviarNotificacionEquipaje($phone, $equipajeData)
    {
        $mensaje = "🧳 Viajes Roxana – Equipaje Registrado\n\n";
        $mensaje .= "✅ ¡Tu equipaje ha sido registrado exitosamente!\n\n";
        $mensaje .= "📋 Detalles del equipaje:\n";
        $mensaje .= "👤 Hijo: {$equipajeData['hijo_nombre']}\n";
        $tipo = Equipaje::etiqueta($equipajeData['tip_maleta'] ?? null, $equipajeData['peso_kg'] ?? null)
            ?: (string) ($equipajeData['tip_maleta'] ?? '');
        $mensaje .= "🎒 Tipo: {$tipo}\n";

        if (! empty($equipajeData['color'])) {
            $mensaje .= "🎨 Color: {$equipajeData['color']}\n";
        }

        if (! empty($equipajeData['marca'])) {
            $mensaje .= "🏷️ Marca: {$equipajeData['marca']}\n";
        }

        if (! empty($equipajeData['lugar_regis'])) {
            $mensaje .= "📍 Lugar: {$equipajeData['lugar_regis']}\n";
        }

        if (! empty($equipajeData['caracteristicas'])) {
            $mensaje .= "📝 Características: {$equipajeData['caracteristicas']}\n";
        }

        $mensaje .= "\n📅 Fecha: ".now()->format('d/m/Y H:i')."\n\n";
        $mensaje .= "🌐 Revisa más detalles en: https://grupoviajesroxana.com\n\n";
        $mensaje .= '¡Que tengas un excelente viaje! 🌟';

        return self::enviarTexto($phone, $mensaje, 'equipaje', [
            'equipaje_id' => $equipajeData['id'] ?? 'N/A',
        ]);
    }

    public static function enviarConfirmacionInscripcion($phone, $hijoName, $subgrupoName, $paqueteName, $email)
    {
        $mensaje = "✅ Confirmación de Inscripción - Viajes Roxana\n\n";
        $mensaje .= "¡Hola! Su hijo(a) {$hijoName} ha sido inscrito exitosamente en:\n";
        $mensaje .= "📍 Paquete: {$paqueteName}\n";
        $mensaje .= "👥 Subgrupo: {$subgrupoName}\n\n";
        $mensaje .= "🔐 Sus credenciales de acceso son:\n";
        $mensaje .= "📧 Usuario: {$email}\n";
        $mensaje .= "Para más detalles, ingrese a: https://grupoviajesroxana.com\n\n";
        $mensaje .= '¡Gracias por confiar en nosotros! 🌟';

        return self::enviarTexto($phone, $mensaje, 'confirmacion-inscripcion', [
            'hijo' => $hijoName,
        ]);
    }

    /**
     * Enviar confirmación de inscripción a apoderado existente (sin credenciales).
     */
    public static function enviarConfirmacionInscripcionExistente($phone, $hijoName, $subgrupoName, $paqueteName)
    {
        $mensaje = "✅ Nueva Inscripción Confirmada - Viajes Roxana\n\n";
        $mensaje .= "¡Hola! Se ha registrado una nueva inscripción:\n\n";
        $mensaje .= "👤 Alumno(a): {$hijoName}\n";
        $mensaje .= "📍 Paquete: {$paqueteName}\n";
        $mensaje .= "👥 Subgrupo: {$subgrupoName}\n\n";
        $mensaje .= "Puede ingresar a su cuenta con sus credenciales habituales en:\n";
        $mensaje .= "🌐 https://grupoviajesroxana.com\n\n";
        $mensaje .= '¡Gracias por confiar nuevamente en nosotros! 🌟';

        return self::enviarTexto($phone, $mensaje, 'confirmacion-inscripcion-existente', [
            'hijo' => $hijoName,
        ]);
    }

    /**
     * Envía un PDF por json.pe (https://docs.json.pe/api-whatsapp/endpoint/enviar-media).
     * El archivo va en Base64: una URL pública dejaría la ficha médica accesible.
     */
    private static function enviarDocumento(
        string $phone,
        string $caption,
        string $pdf,
        string $filename,
        string $contexto,
        array $extraLog = []
    ): bool {
        $extraLog['filename'] = $filename;
        $extraLog['pdf_bytes'] = strlen($pdf);

        return self::postJson(
            self::mediaApiUrl(),
            [
                'number' => self::formatPhoneE164($phone),
                'file' => base64_encode($pdf),
                'filetype' => 'document',
                'filename' => $filename,
                'caption' => $caption,
            ],
            $phone,
            $contexto,
            $extraLog,
            60
        );
    }

    /**
     * Envía un mensaje de texto vía API json.pe (https://docs.json.pe/api-whatsapp/endpoint/enviar-texto).
     */
    private static function enviarTexto(string $phone, string $mensaje, string $contexto, array $extraLog = []): bool
    {
        return self::postJson(
            config('services.whatsapp.api_url', 'https://api.whatsapp.json.pe/send/text'),
            ['text' => $mensaje],
            $phone,
            $contexto,
            array_merge($extraLog, ['message_length' => strlen($mensaje)]),
            20
        );
    }

    /**
     * POST JSON a json.pe. No registra el cuerpo: el PDF va en Base64.
     */
    private static function postJson(
        string $url,
        array $payload,
        string $phone,
        string $contexto,
        array $extraLog,
        int $timeout
    ): bool {
        try {
            $token = config('services.whatsapp.token');

            if (empty($token)) {
                Log::warning('WhatsApp token no configurado', array_merge([
                    'contexto' => $contexto,
                    'phone' => $phone,
                ], $extraLog));

                return false;
            }

            $phoneWithCode = self::formatPhoneE164($phone);
            $payload['number'] = $phoneWithCode;

            Log::info("Iniciando envío de WhatsApp ({$contexto})", array_merge([
                'phone' => $phoneWithCode,
                'api_url' => $url,
                'timestamp' => now(),
            ], $extraLog));

            $curl = curl_init();

            curl_setopt_array($curl, [
                CURLOPT_URL => $url,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_ENCODING => '',
                CURLOPT_MAXREDIRS => 10,
                // 60s por destinatario saturaba nginx (504) en envíos de subgrupo.
                CURLOPT_TIMEOUT => $timeout,
                CURLOPT_CONNECTTIMEOUT => 10,
                CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_1_1,
                CURLOPT_CUSTOMREQUEST => 'POST',
                CURLOPT_POSTFIELDS => json_encode($payload),
                CURLOPT_HTTPHEADER => [
                    'Authorization: Bearer '.$token,
                    'Content-Type: application/json',
                ],
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_SSLVERSION => CURL_SSLVERSION_DEFAULT,
                CURLOPT_USERAGENT => 'ViajesRoxana/1.0',
                CURLOPT_FRESH_CONNECT => true,
                CURLOPT_FORBID_REUSE => true,
            ]);

            $response = curl_exec($curl);
            $httpCode = curl_getinfo($curl, CURLINFO_HTTP_CODE);
            $err = curl_error($curl);

            curl_close($curl);

            $respuestaLog = is_string($response) ? mb_substr($response, 0, 1500) : $response;

            Log::info("Respuesta de API WhatsApp ({$contexto})", [
                'http_code' => $httpCode,
                'response' => $respuestaLog,
                'phone' => $phoneWithCode,
            ]);

            if ($err) {
                Log::error("Error cURL enviando WhatsApp ({$contexto})", array_merge([
                    'error' => $err,
                    'phone' => $phoneWithCode,
                ], $extraLog));

                return false;
            }

            $responseData = json_decode(is_string($response) ? $response : '', true);

            if ($httpCode >= 200 && $httpCode < 300) {
                Log::info("WhatsApp enviado exitosamente ({$contexto})", array_merge([
                    'phone' => $phoneWithCode,
                    'response_data' => $responseData,
                    'timestamp' => now(),
                ], $extraLog));

                return true;
            }

            Log::error("Error en respuesta de API WhatsApp ({$contexto})", array_merge([
                'http_code' => $httpCode,
                'response' => $respuestaLog,
                'phone' => $phoneWithCode,
            ], $extraLog));

            return false;
        } catch (\Exception $e) {
            Log::error("Excepción enviando WhatsApp ({$contexto})", array_merge([
                'exception' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'phone' => $phone,
                'line' => $e->getLine(),
                'file' => $e->getFile(),
            ], $extraLog));

            return false;
        }
    }

    private static function mediaApiUrl(): string
    {
        return config('services.whatsapp.media_api_url', 'https://api.whatsapp.json.pe/send/media');
    }

    /**
     * Primer nombre para saludos. Si el campo viene vacío, usa un trato genérico.
     */
    public static function primerNombreDe(string $nombreCompleto, string $alternativa = 'apoderado'): string
    {
        $nombre = trim($nombreCompleto);

        if ($nombre === '') {
            return $alternativa;
        }

        return preg_split('/\s+/u', $nombre, 2)[0];
    }

    /**
     * Formato E.164 sin "+" requerido por json.pe (ej. Perú: 51999999997).
     * Público para comparar teléfonos del padre y de contactos extra.
     */
    public static function formatPhoneE164(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone);

        // Compatibilidad con registros antiguos: 9 dígitos locales de Perú sin código de país.
        if (strlen($digits) === 9) {
            return '51'.$digits;
        }

        return $digits;
    }
}
