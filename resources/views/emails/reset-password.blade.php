<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Restablecer contraseña - Viajes Roxana</title>
</head>

<body style="margin:0; padding:0; font-family:Arial, sans-serif; color:#222222; background-color:#f7f7f7;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
        style="background-color:#f7f7f7; padding:24px 0;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                    style="max-width:600px; background-color:#ffffff; border-radius:16px; overflow:hidden;">
                    <tr>
                        <td align="center"
                            style="background-color: #333333; background-image: url('https://cdn.viajesroxana.com/viajeros-viajesroxana.jpg'); background-size: cover; background-position: center; padding: 50px 20px;">
                            <!--[if gte mso 9]>
                            <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:140px;">
                            <v:fill type="frame" src="https://cdn.viajesroxana.com/viajeros-viajesroxana.jpg" color="#333333"/>
                            <v:textbox inset="0,0,0,0">
                            <![endif]-->
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center">
                                        <h1
                                            style="margin: 0; font-size: 26px; color: #ffffff; font-weight: bold; text-shadow: 0 2px 4px rgba(0,0,0,0.3);">
                                            Viajes Roxana</h1>
                                    </td>
                                </tr>
                            </table>
                            <!--[if gte mso 9]>
                            </v:textbox>
                            </v:rect>
                            <![endif]-->
                        </td>
                    </tr>

                    <tr>
                        <td style="padding: 40px 32px;">

                          
                            <h2 style="margin: 0 0 16px; font-size: 22px; color: #111111;">
                                ¡Hola, {{ $user->name }}!
                            </h2>

                            <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.5; color: #333333;">
                                Recibiste este correo porque se solicitó un restablecimiento de contraseña para tu
                                cuenta en el intranet de <strong>Viajes Roxana</strong>.
                            </p>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                                style="margin-bottom: 32px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $url }}" target="_blank" rel="noreferrer"
                                            style="display: inline-block; padding: 14px 32px; background-color: #d52e27; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; text-align: center;">
                                            Restablecer contraseña
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p
                                style="margin: 0 0 24px; font-size: 13px; color: #555555; line-height: 1.4; border-top: 1px solid #eeeeee; padding-top: 20px;">
                                Este enlace expirará en {{ $expireMinutes }} minutos. Si tú no solicitaste este cambio,
                                puedes ignorar este mensaje con total tranquilidad; tu contraseña no cambiará.
                            </p>

                            <hr style="border: none; border-top: 1px solid #dddddd; margin: 24px 0;">

                            <p style="margin: 0; font-size: 12px; color: #666666; line-height: 1.5;">
                                Si el botón no funciona, copia y pega el siguiente enlace en tu navegador:<br>
                                <a href="{{ $url }}" target="_blank" rel="noreferrer"
                                    style="color: #0088cc; word-break: break-all; text-decoration: underline;">{{ $url
                                    }}</a>
                            </p>

                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>

</html>