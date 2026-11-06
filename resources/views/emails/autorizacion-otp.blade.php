<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>Código para confirmar tu autorización</title>
    <style>
        @media only screen and (max-width: 640px) {
            .email-container { width: 100% !important; }
            .mobile-padding { padding-left: 24px !important; padding-right: 24px !important; }
            .otp-code { font-size: 30px !important; letter-spacing: 8px !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background-color:#F5F6F8;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
       style="width:100%;background-color:#F5F6F8;">
    <tr>
        <td align="center" style="padding:32px 12px;">
            <table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0"
                   class="email-container"
                   style="width:640px;max-width:640px;background:#FFFFFF;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
                <tr>
                    <td class="mobile-padding" align="center"
                        style="padding:28px 36px;border-bottom:1px solid #EEEEEE;">
                        <img src="https://cdn.viajesroxana.com/logo-rojo-viajesroxana.png"
                             width="200" alt="Viajes Roxana"
                             style="display:block;width:200px;max-width:200px;height:auto;margin:0 auto;border:0;">
                    </td>
                </tr>

                <tr>
                    <td class="mobile-padding" style="padding:44px 40px 42px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                                <td align="center">
                                    <div style="width:72px;height:72px;line-height:72px;border-radius:50%;background:#FFF1F1;border:1px solid #F2D3D2;color:#E32620;font-size:34px;font-weight:700;">
                                        &#128274;
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top:20px;">
                                    <div style="font-size:26px;line-height:34px;font-weight:800;color:#171717;">
                                        ¡Hola, {{ $user->name }}!
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top:8px;">
                                    <div style="font-size:23px;line-height:31px;font-weight:800;color:#E32620;">
                                        Tu código de confirmación
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top:24px;">
                                    <div style="max-width:520px;font-size:15px;line-height:24px;color:#303236;">
                                        @if($eliminaCuenta)
                                            Úsalo para confirmar la eliminación de tu cuenta y los datos de
                                            <strong>{{ $nombreHijo }}</strong>.
                                        @else
                                            Úsalo para confirmar tu respuesta sobre la participación de
                                            <strong>{{ $nombreHijo }}</strong>.
                                        @endif
                                        No sirve para entrar a tu cuenta.
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top:28px;">
                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                        <tr>
                                            <td align="center"
                                                style="padding:22px 28px;background:#FFF7F7;border:1px solid #F2D3D2;border-radius:14px;">
                                                <div class="otp-code"
                                                     style="font-size:36px;line-height:44px;font-weight:800;letter-spacing:10px;color:#171717;">
                                                    {{ $code }}
                                                </div>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                            <tr>
                                <td align="center" style="padding-top:22px;">
                                    <div style="font-size:14px;line-height:22px;color:#5F6368;">
                                        El código vence en
                                        <strong style="color:#E32620;">{{ $expiresInMinutes }} minutos</strong>
                                        y solo puede utilizarse una vez.
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding-top:32px;">
                                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                                           style="background:#F8FAFB;border:1px solid #E7EAEE;border-radius:12px;">
                                        <tr>
                                            <td style="padding:18px 20px;">
                                                <div style="font-size:13px;line-height:20px;font-weight:700;color:#171717;">
                                                    No compartas este código
                                                </div>
                                                <div style="padding-top:5px;font-size:12px;line-height:19px;color:#666B73;">
                                                    Viajes Roxana nunca te lo pedirá por llamada.
                                                    Si no lo solicitaste, puedes ignorar este correo.
                                                </div>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>

                <tr>
                    <td class="mobile-padding"
                        style="padding:24px 40px 28px;background:#FAFAFA;border-top:1px solid #EEEEEE;">
                        <div style="font-size:12px;line-height:19px;font-weight:700;color:#171717;">
                            Tu tranquilidad es nuestra prioridad
                        </div>
                        <div style="padding-top:3px;font-size:11px;line-height:18px;color:#7B8088;">
                            ¿Necesitas ayuda?
                            <a href="mailto:soporte@viajesroxana.com"
                               style="color:#E32620;text-decoration:none;font-weight:600;">
                                soporte@viajesroxana.com
                            </a>
                            @if($whatsapp = preg_replace('/\D+/', '', (string) config('services.whatsapp.contact_phone')))
                                <span style="color:#C5C7CA;">&nbsp;·&nbsp;</span>
                                <a href="https://wa.me/{{ $whatsapp }}" style="color:#16A34A;text-decoration:none;font-weight:600;">&#128172; WhatsApp</a>
                            @endif
                        </div>
                        <div style="padding-top:18px;font-size:10px;line-height:16px;color:#A3A3A3;">
                            © 2026 Viajes Roxana · Todos los derechos reservados
                        </div>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
