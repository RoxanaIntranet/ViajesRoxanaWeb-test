# Módulo de recuperación de contraseña

## Objetivo

Permitir que un usuario registrado **recupere el acceso** a su cuenta cuando olvidó la contraseña, mediante un enlace temporal enviado por correo (y opcionalmente por WhatsApp) que lo lleva a definir una nueva contraseña segura.

---

## Descripción general

El flujo consta de **dos pantallas** Inertia, ambas con `AuthLayout` (split 60/40 en desktop, imagen promocional a la izquierda):

| Pantalla | Ruta | Componente |
| --- | --- | --- |
| Solicitar enlace | `GET /forgot-password` | `Auth/ForgotPassword.jsx` |
| Nueva contraseña | `GET /reset-password/{token}` | `Auth/ResetPassword.jsx` |

El acceso desde login usa el enlace **Olvidé mi contraseña** cuando la ruta `password.request` está registrada (prop `canResetPassword` en `Login.jsx`).

Tras restablecer la contraseña con éxito, el sistema **no inicia sesión automáticamente**: redirige a `/login` con un mensaje flash de confirmación.

---

## Flujo del módulo

### 1. Solicitar enlace de restablecimiento

```
Usuario (sin sesión)
  ↓
GET /forgot-password
  ↓
PasswordResetLinkController@create
  ↓
Inertia: Auth/ForgotPassword.jsx
  (prop: status)
  ↓
Usuario ingresa correo → Enviar enlace
  ↓
POST /forgot-password
  ↓
Validación: email required|email
  ↓
Password::sendResetLink(email)
  ↓
Si el correo existe:
  User::sendPasswordResetNotification(token)
  ├─ ResetPasswordNotification → correo (plantilla emails.reset-password)
  └─ SendResetPasswordWhatsAppJob (solo si users.phone no está vacío)
Si el correo no existe: no se envía nada (el broker no crea token)
  ↓
Redirect back con flash status + sentEmail (siempre pantalla de éxito si el email es válido)
  ↓
UI «Revisa tu correo» (mensaje ambiguo; expireMinutes + reenvío con throttle)
```

### 2. Abrir enlace y definir nueva contraseña

```
Usuario abre enlace del correo o WhatsApp
  (URL: /reset-password/{token}?email=...)
  ↓
GET /reset-password/{token}
  ↓
NewPasswordController@create
  ↓
Inertia: Auth/ResetPassword.jsx
  (props: token, email)
  ↓
Usuario completa nueva contraseña + confirmación
  ↓
POST /reset-password
  ↓
Validación de contraseña (mismas reglas que registro)
  ↓
Password::reset(...)
  ├─ Hash::make(password)
  ├─ remember_token regenerado
  └─ event(PasswordReset)
  ↓
Redirect → login con status «Su contraseña ha sido restablecida.»
```

### Diagrama resumido

```mermaid
flowchart TB
    Login[Login: Olvidé mi contraseña]
    Forgot[GET /forgot-password]
    PostForgot[POST /forgot-password]
    Mail[Correo reset-password]
    WA[WhatsApp json.pe]
    Reset[GET /reset-password/token]
    PostReset[POST /reset-password]
    LoginOk[GET /login con status]

    Login --> Forgot
    Forgot --> PostForgot
    PostForgot --> Mail
    PostForgot --> WA
    Mail --> Reset
    WA --> Reset
    Reset --> PostReset
    PostReset --> LoginOk
```

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/PasswordResetLinkController.php` | Muestra y procesa la solicitud de enlace |
| `app/Http/Controllers/Auth/NewPasswordController.php` | Muestra y procesa el formulario de nueva contraseña |
| `app/Models/User.php` | Sobrescribe `sendPasswordResetNotification` (correo + job WhatsApp) |
| `app/Notifications/ResetPasswordNotification.php` | Notificación de correo con URL firmada por token |
| `app/Jobs/SendResetPasswordWhatsAppJob.php` | Envío asíncrono del mismo enlace por WhatsApp |
| `app/Services/WhatsAppService.php` | Método `enviarRestablecerContrasena` |
| `resources/js/Pages/Auth/ForgotPassword.jsx` | UI solicitud de correo y pantalla de éxito |
| `resources/js/Pages/Auth/ResetPassword.jsx` | UI nueva contraseña con checklist en vivo |
| `resources/views/emails/reset-password.blade.php` | Plantilla HTML del correo |
| `lang/es/passwords.php` | Mensajes del broker de contraseñas |
| `config/auth.php` | Expiración y throttle del token |
| `tests/Feature/Auth/PasswordResetTest.php` | Pruebas del flujo completo |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/forgot-password` | `password.request` | `guest`, `nocache` |
| POST | `/forgot-password` | `password.email` | `guest`, `nocache` |
| GET | `/reset-password/{token}` | `password.reset` | `guest`, `nocache` |
| POST | `/reset-password` | `password.store` | `guest`, `nocache` |

---

## Tablas relacionadas

| Tabla | Uso |
| --- | --- |
| `users` | Usuario que solicita el reset; campo `phone` habilita WhatsApp |
| `password_reset_tokens` | Token hasheado por correo (`email` PK, `token`, `created_at`) |

---

## Datos del formulario

### Solicitud de enlace (`ForgotPassword.jsx`)

| Campo | Frontend | Backend | Notas |
| --- | --- | --- | --- |
| `email` | Obligatorio, type email | `required`, `email` | Errores en clave `email` |

### Nueva contraseña (`ResetPassword.jsx`)

| Campo | Frontend | Backend | Notas |
| --- | --- | --- | --- |
| `token` | Hidden (prop de ruta) | `required` | Token de la URL |
| `email` | Readonly (precargado) | `required`, `email` | Viene del query string del enlace |
| `password` | Obligatorio | `required`, `confirmed`, `min:8`, regex mayúscula y número | Checklist visual en cliente |
| `password_confirmation` | Obligatorio | Debe coincidir con `password` | Se limpia tras enviar (`onFinish`) |

### Props de página

| Prop | Pantalla | Origen | Uso |
| --- | --- | --- | --- |
| `status` | ForgotPassword | `session('status')` | Alterna formulario ↔ confirmación de envío |
| `sentEmail` | ForgotPassword | `session('sentEmail')` | Correo usado en el reenvío y precarga |
| `expireMinutes` | ForgotPassword | `config/auth.php` (`passwords.*.expire`) | Texto de vigencia del enlace |
| `resendThrottleSeconds` | ForgotPassword | `config/auth.php` (`passwords.*.throttle`) | Contador de espera para reenviar |
| `token` | ResetPassword | `$request->route('token')` | Token del enlace |
| `email` | ResetPassword | `$request->email` | Correo asociado al token |

---

## Reglas de negocio

### Política de contraseña

Alineada con el registro (`NewPasswordController` y `Register.jsx`):

- Mínimo **8 caracteres**.
- Al menos **una letra mayúscula**.
- Al menos **un número**.
- Debe coincidir con la confirmación.

`ResetPassword.jsx` muestra un checklist en tiempo real; el backend rechaza contraseñas que no cumplan las reglas aunque el cliente las marque como válidas parcialmente.

### Token de restablecimiento

- Se guarda hasheado en `password_reset_tokens`.
- **Expira a los 60 minutos** (`config/auth.php` → `passwords.users.expire`).
- **Throttle de 60 segundos** entre solicitudes repetidas para el mismo correo (`passwords.users.throttle`).
- Tras un reset exitoso el token deja de ser válido y se regenera `remember_token` del usuario (invalida sesiones «recordarme» previas).

### Correo electrónico

- Asunto: «Restablecer contraseña - Viajes Roxana».
- El enlace apunta a `route('password.reset', ['token' => ..., 'email' => ...])`.
- La plantilla muestra la validez dinámica con `$expireMinutes` desde configuración.

### WhatsApp (complementario)

- Solo se encola si `users.phone` tiene valor.
- Usa el **mismo URL** que el correo.
- Fallos en la cola o en json.pe se registran en log; **no bloquean** el envío del correo.
- Requiere `WHATSAPP_API_URL` y `WHATSAPP_TOKEN` operativos (ver [arquitectura.md](../arquitectura.md)).

### Mensajes al usuario

| Momento | Comportamiento |
| --- | --- |
| Solicitud aceptada (correo exista o no) | Flash `status` + `sentEmail`; UI genérica «Si existe una cuenta…» (anti-enumeración) |
| Demasiadas solicitudes (throttle) | Mantiene pantalla de éxito; error en `email` (`passwords.throttled`) y contador de reenvío |
| Token inválido o expirado | Error en `email` al enviar el formulario de reset (`passwords.token`) |
| Reset exitoso | Redirect a login con `passwords.reset` |

### Seguridad y alcance

- Rutas bajo middleware `guest` + `nocache`: un usuario autenticado se redirige a su destino por rol (`PostLoginRedirector::homeFor`), no al formulario.
- El reset aplica al guard `web` sobre la tabla `users` (padres, administradores, TC y doctores).
- **No aplica** a la contraseña del hijo en la app móvil (`hijos.password_hijo`); ese flujo es independiente.

---

## Interfaz de usuario

### ForgotPassword

**Estado inicial:** título «Restablecer contraseña», campo de correo, botón «Enviar enlace», enlace «Volver al inicio de sesión».

**Estado con `status`:** icono de éxito, título «¡Revisa tu correo!», texto ambiguo si existe cuenta, vigencia con `expireMinutes`, aviso de spam, botón «Aceptar» hacia login y opción «¿No recibiste el correo?» con contador `resendThrottleSeconds` para reenviar.

Componentes reutilizados: `AuthLayout`, `AuthCard`, `AuthSectionDivider`, primitivas `@/Components/ui`.

### ResetPassword

- Correo en campo readonly con estilo «identidad confirmada» (borde verde).
- Dos campos `PasswordInput` (nueva + confirmación) con icono de candado.
- Lista de requisitos con iconos ✓ / ✗ según lo escrito.
- Botón «Restablecer contraseña» y enlace de retorno a login.

---

## Decisiones técnicas

**Fecha:** Agosto 2026

### Notificación personalizada en `User`

**Por qué:** Sustituir la plantilla Markdown por defecto de Breeze por `emails.reset-password`, alineada con la marca.

**Alternativa descartada:** Mantener `MailMessage` genérico de Laravel.

### WhatsApp en job separado

**Por qué:** No bloquear la respuesta HTTP si json.pe tarda o falla; mismo criterio que registro de bienvenida.

**Alternativa descartada:** Enviar WhatsApp de forma síncrona dentro de `sendPasswordResetNotification`.

### Sin auto-login tras reset

**Por qué:** Comportamiento estándar de Breeze; el usuario confirma la nueva contraseña al iniciar sesión.

### Respuesta ambigua si el correo no existe

**Por qué:** Evita enumerar cuentas. `PasswordResetLinkController` siempre redirige con pantalla de éxito salvo errores de formato; el throttle se maneja sin volver al formulario vacío.

### Props de vigencia y throttle desde backend

**Por qué:** La UI lee `expireMinutes` y `resendThrottleSeconds` de `config/auth.php`, igual que la plantilla de correo, para no hardcodear tiempos.

### Reglas de contraseña duplicadas en controlador

**Por qué:** Validación explícita en `NewPasswordController` con mensajes en español.

**Mejora pendiente:** Extraer reglas compartidas con registro a un helper o FormRequest único (mencionado también en [register.md](./register.md)).

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Correo no registrado | Misma pantalla de éxito que un envío real (no revela si la cuenta existe) |
| Solicitudes muy seguidas | Error en `email` en la pantalla de éxito; contador de reenvío activo |
| Token expirado o ya usado | Error en `email` al POST reset |
| Contraseña débil | Error en `password` con mensaje de longitud o regex |
| Confirmación distinta | Error de validación `confirmed` |
| SMTP no configurado | El POST puede responder OK pero el correo no llega; revisar logs y `.env` |
| WhatsApp falla | Correo sigue siendo el canal principal; error solo en log |
| Usuario sin teléfono | Solo correo; job WhatsApp no se encola |

---

## Relación con otros módulos

- **[login.md](./login.md):** punto de entrada «Olvidé mi contraseña» y destino final con mensaje `status` tras reset.
- **[register.md](./register.md):** mismas reglas de contraseña al crear cuenta.
- **Perfil (`password.update`):** cambio de contraseña estando logueado; flujo distinto, no usa token por correo.
- **Confirmación de contraseña (`password.confirm`):** revalidación de contraseña actual para acciones sensibles en sesión activa.

---

## Limitaciones conocidas

- La operación depende de **SMTP funcional**; en producción aún debe validarse (ver [arquitectura.md](../arquitectura.md)).
- El broker de Laravel no envía correo si el usuario no existe; la UI igualmente muestra éxito para no filtrar cuentas.

---

## Futuras mejoras

- Unificar reglas de contraseña en un solo helper PHP compartido con registro.
- Tests de integración con cola real de WhatsApp en entorno de staging.
