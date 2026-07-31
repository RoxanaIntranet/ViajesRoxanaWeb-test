<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Restablecer contraseña - Viajes Roxana</title>
</head>
<body style="margin:0; padding:24px; font-family:Arial, sans-serif; color:#222222; background-color:#f7f7f7;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border:1px solid #dddddd;">
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 20px; font-size:24px; color:#d52e27;">Restablecer contraseña</h1>

                            <p style="margin:0 0 16px;">Hola, {{ $user->name }}.</p>

                            <p style="margin:0 0 16px;">
                                Recibiste este correo porque se solicitó un restablecimiento de contraseña para tu cuenta en Viajes Roxana.
                            </p>

                            <p style="margin:0 0 24px;">
                                <a href="{{ $url }}" target="_blank" rel="noreferrer" style="display:inline-block; padding:12px 24px; background-color:#d52e27; color:#ffffff; text-decoration:none; border-radius:4px; font-weight:bold;">
                                    Restablecer contraseña
                                </a>
                            </p>

                            <p style="margin:0 0 16px; font-size:14px; color:#555555;">
                                Este enlace expirará en {{ $expireMinutes }} minutos.
                            </p>

                            <p style="margin:0 0 16px; font-size:14px; color:#555555;">
                                Si no solicitaste el restablecimiento, puedes ignorar este mensaje. Tu contraseña no cambiará.
                            </p>

                            

                            <p style="margin:24px 0 0;">Gracias,<br>Equipo Viajes Roxana</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
