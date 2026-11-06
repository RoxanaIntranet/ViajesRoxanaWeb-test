<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $tipo === 'confirmacion' ? 'Confirmación de eliminación de cuenta' : 'Eliminación de cuenta y datos personales' }}</title>
</head>
<body style="margin:0;padding:0;background:#F5F6F8;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F5F6F8;">
    <tr>
        <td align="center" style="padding:32px 12px;">
            <table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="width:640px;max-width:640px;background:#FFFFFF;border-radius:20px;">
                <tr>
                    <td align="center" style="padding:28px 36px;border-bottom:1px solid #EEEEEE;">
                        <img src="https://cdn.viajesroxana.com/logo-rojo-viajesroxana.png" width="200" alt="Viajes Roxana" style="display:block;width:200px;max-width:200px;height:auto;border:0;">
                    </td>
                </tr>
                <tr>
                    <td style="padding:36px 40px 40px;font-size:16px;line-height:26px;color:#303236;">
                        @if($tipo === 'confirmacion')
                            <p style="margin:0 0 16px;font-size:22px;line-height:30px;font-weight:800;color:#171717;">Confirmación de eliminación de cuenta</p>
                            <p style="margin:0 0 12px;">Estimado usuario:</p>
                            <p style="margin:0 0 12px;">Le confirmamos que su cuenta ha sido eliminada correctamente de nuestra plataforma.</p>
                            <p style="margin:0 0 12px;">Gracias por haber utilizado nuestros servicios.</p>
                            <p style="margin:24px 0 0;font-weight:700;color:#171717;">Viajes Roxana | Siempre Conectados</p>
                        @else
                            <p style="margin:0 0 16px;font-size:22px;line-height:30px;font-weight:800;color:#171717;">Eliminación de cuenta y datos personales</p>
                            <p style="margin:0 0 12px;">Estimado padre de familia:</p>
                            <p style="margin:0 0 12px;">Si desea eliminar su cuenta y los datos de su hijo(a) de nuestra plataforma, siga estos pasos:</p>
                            <ol style="margin:0 0 16px;padding-left:20px;">
                                <li style="margin-bottom:8px;">Ingrese a su cuenta:<br><a href="{{ $url }}" style="color:#0F766E;">{{ $url }}</a></li>
                                <li style="margin-bottom:8px;">En la pantalla principal, seleccione «Solicitud de eliminación de datos».</li>
                                <li style="margin-bottom:8px;">Lea la información, marque la casilla de aceptación y presione «Sí, aceptar eliminar cuenta».</li>
                                <li style="margin-bottom:8px;">Solicite su código de verificación por WhatsApp o correo electrónico.</li>
                                <li>Ingrese el código recibido y presione «Confirmar eliminación».</li>
                            </ol>
                            <p style="margin:0 0 12px;">Su cuenta será eliminada y recibirá un mensaje de confirmación. El sistema lo llevará a la pantalla de inicio de sesión.</p>
                            <p style="margin:0 0 12px;"><strong>Importante:</strong> esta acción es definitiva y perderá el acceso a su cuenta.</p>
                            <p style="margin:24px 0 0;font-weight:700;color:#171717;">Viajes Roxana | Siempre Conectados</p>
                        @endif
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
