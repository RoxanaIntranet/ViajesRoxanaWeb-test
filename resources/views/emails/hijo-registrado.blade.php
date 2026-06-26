<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hijo registrado</title>
</head>
<body style="margin:0; padding:24px; font-family:Arial, sans-serif; color:#222222; background-color:#f7f7f7;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border:1px solid #dddddd;">
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 20px; font-size:24px; color:#d52e27;">Hijo registrado</h1>

                            <p style="margin:0 0 16px;">Hola, {{ $user->name }}.</p>

                            <p style="margin:0 0 16px;">
                                Se registró correctamente un hijo en tu cuenta de Viajes Roxana.
                            </p>

                            <div style="margin:0 0 16px; padding:16px; border:1px solid #dddddd; background-color:#fafafa;">
                                <p style="margin:0 0 8px;">
                                        <strong>Nombre:</strong> {{ $hijo->nombres }}<br>
                                        <strong>Documento:</strong> {{ strtoupper(str_replace('_', ' ', $hijo->doc_tipo)) }} - {{ $hijo->doc_numero }}<br>
                                        @if($hijo->fecha_nacimiento)
                                            <strong>Fecha de nacimiento:</strong> {{ $hijo->fecha_nacimiento->format('d/m/Y') }}<br>
                                        @endif
                                </p>
                            </div>

                            <p style="margin:0 0 16px;">
                                Si no reconoces este registro, comunícate con el equipo de Viajes Roxana.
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
