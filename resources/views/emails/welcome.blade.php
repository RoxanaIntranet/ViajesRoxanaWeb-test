<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Registro exitoso en Viajes Roxana</title>
</head>
<body style="margin:0; padding:24px; font-family:Arial, sans-serif; color:#222222; background-color:#f7f7f7;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border:1px solid #dddddd;">
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 20px; font-size:24px; color:#d52e27;">Registro exitoso</h1>

                            <p style="margin:0 0 16px;">Hola, {{ $user->name }}.</p>

                            <p style="margin:0 0 16px;">
                                Tu registro en la intranet de Viajes Roxana se completó correctamente.
                            </p>

                            <p style="margin:0 0 16px;">
                                Correo registrado: <strong>{{ $user->email }}</strong>
                            </p>

                            <p style="margin:0 0 16px;">
                                Ya puedes ingresar a tu cuenta con el correo registrado y la contraseña que creaste.
                            </p>

                            <p style="margin:0 0 16px;">
                                Accede desde aquí:
                                <a href="https://grupoviajesroxana.com/" target="_blank" rel="noreferrer">https://grupoviajesroxana.com/</a>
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
