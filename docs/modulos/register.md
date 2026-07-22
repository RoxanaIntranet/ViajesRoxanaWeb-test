## Registro

El formulario de registro ahora solicita el campo `parentesco` como una lista desplegable obligatoria.

Tras crear la cuenta, el sistema encola en segundo plano:

- `SendWelcomeEmailJob` — correo de bienvenida.
- `SendWelcomeWhatsAppJob` — mensaje de WhatsApp al teléfono registrado.

### Teléfono internacional

El formulario incluye un selector de **código de país** y un campo para el número local (sin prefijo).

Ejemplo Perú: `+51` + `987654321` → se guarda como `51987654321`.

Si el envío falla, el registro igual se completa. Ver detalle en `docs/modulos/whatsapp-registro.md`.

### Valores guardados

El campo se almacena en `users.parentesco` como entero:

- `1`: Padre
- `2`: Madre
- `3`: Apoderado
- `4`: Tutor(a)
- `5`: Abuelo(a)
- `6`: Abuela
- `7`: Tío(a)
- `8`: Tía
- `9`: Hermano(a)
- `10`: Hermana
- `11`: Otro
