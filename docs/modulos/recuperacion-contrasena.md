# Módulo de recuperación de contraseña

## Resumen

Permitir que un usuario registrado **recupere el acceso** a su cuenta cuando olvidó la contraseña, mediante un enlace temporal enviado por correo (y opcionalmente por WhatsApp) que lo lleva a definir una nueva contraseña segura.

---

## Acceso

El flujo activo empieza en [Login](./login.md). Escribe tu correo y pulsa **¿Olvidó su contraseña?**. Cuando aparezcan los canales OTP, selecciona **¿Desea restablecer su contraseña?** y pulsa **Restablecer contraseña** para enviar el enlace sin volver a escribir el correo. Para entrar con un código sin cambiar la contraseña, elige un canal OTP en su lugar.

| Pantalla | Ruta | Componente |
| --- | --- | --- |
| Solicitar enlace | `POST /forgot-password` desde `/login` | `Auth/Login.jsx` |
| Nueva contraseña | `GET /reset-password/{token}` | `Auth/ResetPassword.jsx` |

La ruta `password.request` (`GET /forgot-password`) existe, pero redirige a `/login`; no renderiza `Auth/ForgotPassword.jsx`.

Tras restablecer la contraseña con éxito, el sistema **no inicia sesión automáticamente**: redirige a `/login` con un mensaje flash de confirmación.

---

## Flujo del módulo

### 1. Solicitar enlace de restablecimiento

```
Usuario (sin sesión)
  ↓
GET /login → «¿Olvidó su contraseña?» → consulta de canales OTP
  ↓
«Restablecer contraseña» → confirmar envío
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
Redirect back con flash status + sentEmail; si el broker limita, también error en email
  ↓
Login muestra el toast «Solicitud recibida» ante una respuesta Axios exitosa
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

## Referencias y pruebas

- [Rutas web](../../routes/web.php), [solicitud del enlace](../../app/Http/Controllers/Auth/PasswordResetLinkController.php), [cambio de contraseña](../../app/Http/Controllers/Auth/NewPasswordController.php) y [broker configurado](../../config/auth.php).
- [PasswordResetTest](../../tests/Feature/Auth/PasswordResetTest.php) comprueba con dobles de prueba la notificación, el job según disponibilidad de teléfono, el formulario con token y el cambio de contraseña. El caso `test_reset_password_link_screen_can_be_rendered` espera `200` de `GET /forgot-password`, pero la ruta actual redirige: discrepancia detectada por lectura, no por ejecución. No cubre el flujo React/Axios tal como lo recorre el usuario.

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/PasswordResetLinkController.php` | `store` procesa la solicitud; `create` no está conectado al GET actual |
| `app/Http/Controllers/Auth/NewPasswordController.php` | Muestra y procesa el formulario de nueva contraseña |
| `app/Models/User.php` | Sobrescribe `sendPasswordResetNotification` (correo + job WhatsApp) |
| `app/Notifications/ResetPasswordNotification.php` | Correo con URL que incluye token y correo; no usa middleware `signed` |
| `app/Jobs/SendResetPasswordWhatsAppJob.php` | Envío asíncrono del mismo enlace por WhatsApp |
| `app/Services/WhatsAppService.php` | Método `enviarRestablecerContrasena` |
| `resources/js/Pages/Auth/Login.jsx` | UI activa para enviar la solicitud |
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

### Solicitud de enlace (`Login.jsx`)

| Campo | Frontend | Backend | Notas |
| --- | --- | --- | --- |
| `email` | Obligatorio, type email | `required`, `email` | Errores en clave `email` |

### Nueva contraseña (`ResetPassword.jsx`)

| Campo | Frontend | Backend | Notas |
| --- | --- | --- | --- |
| `token` | Dato de `useForm`, no editable en la UI | `required` | Token de la URL |
| `email` | Readonly (precargado) | `required`, `email` | Viene del query string del enlace |
| `password` | Obligatorio | `required`, `confirmed`, `min:8`, regex mayúscula y número | Checklist visual en cliente |
| `password_confirmation` | Obligatorio | Debe coincidir con `password` | Se limpia tras enviar (`onFinish`) |

### Props de pantalla

| Prop | Pantalla | Origen | Uso |
| --- | --- | --- | --- |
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
| Solicitud aceptada (correo exista o no) | El POST devuelve un flash genérico; el toast de Login no confirma entrega |
| Demasiadas solicitudes (throttle) | El POST añade error de sesión `passwords.throttled`; el envío desde Login no implementa contador ni interpreta ese error en una redirección exitosa |
| Token inválido o expirado | Error en `email` al enviar el formulario de reset (`passwords.token`) |
| Reset exitoso | Redirect a login con `passwords.reset` |

### Seguridad y alcance

- Rutas bajo middleware `guest` + `nocache`: un usuario autenticado se redirige a su destino por rol (`PostLoginRedirector::homeFor`), no al formulario.
- El reset aplica al guard `web` sobre la tabla `users` (padres, administradores, TC y doctores).
- **No aplica** a la contraseña del hijo en la app móvil (`hijos.password_hijo`); ese flujo es independiente.

---

## Interfaz de usuario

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

**Por qué:** Para correo inexistente, el controlador imita la respuesta de una solicitud aceptada. Ese comportamiento se limita al POST y no vuelve uniforme el flujo completo: el paso anterior de Login distingue cuentas inexistentes y el broker devuelve un error diferenciado para solicitudes limitadas.

### Reglas de contraseña duplicadas en controlador

**Por qué:** Validación explícita en `NewPasswordController` con mensajes en español.

**Mejora pendiente:** Extraer reglas compartidas con [registro](./register.md) a un helper o FormRequest único.

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Correo no registrado | El paso de canales lo indica; si el POST de recuperación recibe ese correo, no se genera token y devuelve flash genérico |
| Solicitudes muy seguidas | El broker aplica su espera; el toast no garantiza que haya emitido otro enlace |
| Token expirado o ya usado | Error en `email` al POST reset |
| Contraseña débil | Error en `password` con mensaje de longitud o regex |
| Confirmación distinta | Error de validación `confirmed` |
| Transporte de correo no disponible | El correo se intenta primero, en la solicitud; si lanza una excepción, el flujo no alcanza el despacho de WhatsApp |
| WhatsApp falla | Correo sigue siendo el canal principal; error solo en log |
| Usuario sin teléfono | Solo correo; job WhatsApp no se encola |

---

## Relación con otros módulos

- **[login.md](./login.md):** punto de entrada «¿Olvidó su contraseña?» y destino final con mensaje `status` tras reset.
- **[register.md](./register.md):** mismas reglas de contraseña al crear cuenta.
- **Perfil (`password.update`):** cambio de contraseña estando logueado; flujo distinto, no usa token por correo.
- **Confirmación de contraseña (`password.confirm`):** revalidación de contraseña actual para acciones sensibles en sesión activa.

---

## Límites

- Verificar en cada entorno el transporte de correo, la URL base que se usa al generar enlaces desde el worker y la cola de WhatsApp. No se verificó entrega real.
- Regenerar `remember_token` no equivale a invalidar todas las sesiones web ya abiertas; este controlador no hace ese cierre global.

---

## Futuras mejoras

- Unificar reglas de contraseña en un solo helper PHP compartido con registro.
- Tests de integración con cola real de WhatsApp en entorno de staging.
