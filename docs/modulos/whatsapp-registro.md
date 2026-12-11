# WhatsApp y correo de bienvenida (registro)

## Resumen

Tras crear la cuenta de un apoderado, el sistema intenta enviar un **correo** y un **WhatsApp** de bienvenida. El éxito del alta no depende de la entrega.

---

## Acceso

No hay pantalla ni ruta de reenvío de bienvenida. Al finalizar [el registro](./register.md), `RegisteredUserController` crea el usuario, emite `Registered`, despacha cada job por separado y luego inicia sesión:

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
User::create + evento Registered
  ↓
try { SendWelcomeEmailJob::dispatch($user) }
try { SendWelcomeWhatsAppJob::dispatch($user) }
  ↓
Auth::login
  ↓
Redirect /?registrar_hijo=1 + flash registration_toast
```

Cola / worker:

```
SendWelcomeEmailJob → Mail::send('emails.welcome', …)
SendWelcomeWhatsAppJob → WhatsAppService::enviarWhatsApp(phone, name)
```

---

## Referencias y pruebas

- [Controlador de registro](../../app/Http/Controllers/Auth/RegisteredUserController.php), [job de correo](../../app/Jobs/SendWelcomeEmailJob.php), [job de WhatsApp](../../app/Jobs/SendWelcomeWhatsAppJob.php), [servicio](../../app/Services/WhatsAppService.php) y [plantilla del correo](../../resources/views/emails/welcome.blade.php).
- [RegistrationTest](../../tests/Feature/Auth/RegistrationTest.php) verifica el alta y la redirección; no afirma despacho ni entrega de bienvenida. [WhatsAppFloatButtonTest](../../tests/Feature/WhatsAppFloatButtonTest.php) verifica el botón de soporte, no estos jobs. Para verificar la integración, usar una cuenta de prueba, el buzón y un teléfono controlados, y comprobar el procesamiento de ambos jobs y la recepción por separado.

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/RegisteredUserController.php` | Encola jobs tras el alta |
| `app/Jobs/SendWelcomeEmailJob.php` | Correo de bienvenida |
| `app/Jobs/SendWelcomeWhatsAppJob.php` | WhatsApp de bienvenida |
| `app/Services/WhatsAppService.php` | `enviarWhatsApp` |
| `resources/views/emails/welcome.blade.php` | Plantilla HTML |

---

## Reglas de negocio

- El destino sale de `users.phone` (prefijo de país y número concatenados). El servicio vuelve a normalizarlo: deja solo dígitos y ante nueve dígitos agrega `51`.
- Los dos despachos son independientes y no dependen de la casilla de marketing.
- Fallo de cola, SMTP o json.pe **no** revierte el usuario ni cierra la sesión.
- Con una conexión asíncrona (`database` en el ejemplo), el worker debe consumir la misma conexión y cola. Con `sync`, el trabajo se ejecuta en la solicitud: los errores se capturan, pero la latencia sí puede demorar el alta.

---

## Dependencias por entorno

Usa [`.env.example`](../../.env.example), [configuración de cola](../../config/queue.php), [correo](../../config/mail.php) y [servicios](../../config/services.php) como referencia. En desarrollo usa un transporte de correo de prueba y no uses el token ni los contactos de producción. En staging/producción confirma el transporte, las credenciales de json.pe, PHP con cURL, la salida HTTPS y el worker si la cola es asíncrona. `MAIL_MAILER=log` o `array` no entrega correo a un buzón real.

```env
MAIL_MAILER=smtp
MAIL_HOST=…
MAIL_PORT=…
MAIL_USERNAME=…
MAIL_PASSWORD=…
MAIL_FROM_ADDRESS=…
MAIL_FROM_NAME="Viajes Roxana"

WHATSAPP_API_URL=https://api.whatsapp.json.pe/send/text
WHATSAPP_TOKEN=

QUEUE_CONNECTION=database
```

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| SMTP mal configurado | Usuario creado; correo no llega; error en log del job |
| `WHATSAPP_TOKEN` inválido | Usuario creado; WhatsApp no llega; error en log |
| Cola sin worker | Jobs quedan pendientes hasta procesar la cola |
| Usuario sin teléfono | El alta normal exige teléfono. Si llega un usuario con valor nulo al job, no hay una salida temprana; la excepción queda capturada y se registra |

## Límites

- `WhatsAppService` devuelve `false` ante un fallo sin excepción; el job de bienvenida no inspecciona el retorno. Los jobs también capturan errores sin relanzarlos: un job procesado no acredita entrega ni garantiza reintento automático.
- El servicio interpreta HTTP 2xx como envío aceptado; no verifica recepción final. Sus logs incluyen teléfono y respuestas del proveedor, y el correo puede registrar la dirección en errores. Restringir acceso y retención, y evitar compartir esos registros sin anonimizar.

---

## Relación con otros módulos

- **[register.md](./register.md):** flujo completo de alta.
- **[recuperacion-contrasena.md](./recuperacion-contrasena.md):** mismo criterio de WhatsApp en job separado.
- **[login.md](./login.md):** OTP también usa `WhatsAppService::enviarCodigoAcceso`.
- **Vinculación de hijo:** jobs distintos (`SendHijoRegistradoEmailJob`, `SendHijoVinculacionWhatsAppJob`).
- **Fichas del hijo completas:** jobs distintos (`SendFichasCompletasEmailJob`, `SendFichasCompletasWhatsAppJob`), solo al cruzar a 100% la primera vez.
