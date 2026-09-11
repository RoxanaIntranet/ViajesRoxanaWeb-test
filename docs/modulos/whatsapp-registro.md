# WhatsApp y correo de bienvenida (registro)

## Objetivo

Tras crear la cuenta de un apoderado, notificar por **correo** y **WhatsApp** sin bloquear el registro ni el login automático si el proveedor externo falla.

---

## Descripción general

Al finalizar `POST /register`, `RegisteredUserController` crea el usuario, dispara `Registered`, inicia sesión y encola (en `try/catch`):

| Job | Canal | Contenido |
| --- | --- | --- |
| `SendWelcomeEmailJob` | SMTP / Laravel Mail | Plantilla `emails.welcome`, asunto «Registro exitoso en Viajes Roxana» |
| `SendWelcomeWhatsAppJob` | json.pe vía `WhatsAppService::enviarWhatsApp` | Saludo con el primer nombre y pedido de continuar en la misma pantalla para vincular al hijo |

Si el `dispatch` falla, se registra en `storage/logs` y el alta **continúa** con sesión activa.

---

## Flujo

```
RegisteredUserController@store
  ↓
User::create + Auth::login
  ↓
try { SendWelcomeEmailJob::dispatch($user) }
try { SendWelcomeWhatsAppJob::dispatch($user) }
  ↓
Redirect /?registrar_hijo=1 + flash registration_toast
```

Cola / worker:

```
SendWelcomeEmailJob → Mail::send('emails.welcome', …)
SendWelcomeWhatsAppJob → WhatsAppService::enviarWhatsApp(phone, name)
```

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/RegisteredUserController.php` | Encola jobs tras el alta |
| `app/Jobs/SendWelcomeEmailJob.php` | Correo de bienvenida |
| `app/Jobs/SendWelcomeWhatsAppJob.php` | WhatsApp de bienvenida |
| `app/Services/WhatsAppService.php` | `enviarWhatsApp` |
| `resources/views/emails/welcome.blade.php` | Plantilla HTML |

---

## Reglas de negocio

- El teléfono guardado en `users.phone` es el destino WhatsApp (código de país + número concatenados en el registro).
- Fallo de cola, SMTP o json.pe **no** revierte el usuario ni cierra la sesión.
- Requiere `QUEUE_CONNECTION` operativo para jobs asíncronos, más `WHATSAPP_API_URL` / `WHATSAPP_TOKEN` para WhatsApp y SMTP para el correo.

---

## Configuración (`.env`)

```env
MAIL_MAILER=smtp
MAIL_HOST=…
MAIL_PORT=…
MAIL_USERNAME=…
MAIL_PASSWORD=…
MAIL_FROM_ADDRESS=…
MAIL_FROM_NAME="Viajes Roxana"

WHATSAPP_API_URL=https://api.whatsapp.json.pe/send/text
WHATSAPP_TOKEN=tu_token_aqui

QUEUE_CONNECTION=database   # o redis, según entorno
```

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| SMTP mal configurado | Usuario creado; correo no llega; error en log del job |
| `WHATSAPP_TOKEN` inválido | Usuario creado; WhatsApp no llega; error en log |
| Cola sin worker | Jobs quedan pendientes hasta procesar la cola |
| Usuario sin teléfono | El job WhatsApp puede ejecutarse igual; el servicio fallará o no enviará según validación interna |

---

## Relación con otros módulos

- **[register.md](./register.md):** flujo completo de alta.
- **[recuperacion-contrasena.md](./recuperacion-contrasena.md):** mismo criterio de WhatsApp en job separado.
- **[login.md](./login.md):** OTP también usa `WhatsAppService::enviarCodigoAcceso`.
- **Vinculación de hijo:** jobs distintos (`SendHijoRegistradoEmailJob`, `SendHijoVinculacionWhatsAppJob`).
- **Fichas del hijo completas:** jobs distintos (`SendFichasCompletasEmailJob`, `SendFichasCompletasWhatsAppJob`), solo al cruzar a 100% la primera vez.
