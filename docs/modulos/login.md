# Módulo de inicio de sesión

## Resumen

El acceso web admite correo y contraseña o un código de un solo uso (OTP) por correo o WhatsApp. Ambos métodos abren una sesión Laravel para una cuenta activa y comparten la redirección por rol: administrador, encargado, TC, doctor o apoderado.

---

## Acceso

La pantalla de login usa un layout **split 60/40** en desktop (banner publicitario / formulario):

1. **Panel izquierdo** — Imagen promocional (`/imgs/login-hero.jpg`), visible solo desde `lg` en adelante.
2. **Panel derecho** — Fondo beige (`#F9F7F2`), tarjeta blanca con logo, mensaje de bienvenida, formulario (correo, contraseña, recordarme / olvidé contraseña), enlace a registro y aviso de confianza.

En móvil solo se muestra el panel del formulario. Para usar un código, escribe primero el correo y pulsa **¿Olvidó su contraseña?**: verás los canales del OTP y una opción separada para restablecer la contraseña.

El flujo de contraseña sigue **Laravel Breeze + Inertia + React** mediante `POST /login`. El método OTP usa endpoints JSON bajo `/login/otp/*` y el mismo guard web; ambos regeneran la sesión al autenticarse.

---

## Flujo del módulo

### Mostrar formulario

```
Visitante
  ↓
GET /login
  ↓
AuthenticatedSessionController@create
  ↓
Inertia: Auth/Login.jsx
  (props: canResetPassword, status)
```

### Iniciar sesión con contraseña

```
Usuario → Iniciar sesión
  ↓
POST /login (Inertia useForm)
  ↓
LoginRequest (validación + authenticate)
  ↓
Auth::attempt(email, password, remember)
  ↓
session()->regenerate()
  ↓
Toast SweetAlert2:
  - success: «Inicio de sesión exitoso» / «Bienvenido nuevamente»
  - correo sin cuenta: «Esta cuenta no existe» / «Revise el correo o regístrese para crear una cuenta.»
  - error: «No pudimos iniciar sesión» / mensaje de `auth.failed` o `auth.throttle`
  ↓
Redirección según rol:
  - administrador, encargado, TC, doctor o inicio (ver destinos más abajo)
```

### Iniciar sesión con código OTP

```
Usuario escribe correo
  ↓
POST /login/otp/channels
  ↓
Si el correo no está registrado: toast «Esta cuenta no existe»
  ↓
Cuenta activa: se guarda el ID del usuario en sesión y se muestran los destinos enmascarados
  ↓
Usuario elige correo o WhatsApp
  ↓
POST /login/otp/send
  ↓
Código aleatorio de 6 dígitos, hash en login_otps, vigencia 5 minutos
  ↓
Mail directo o WhatsApp json.pe
  ↓
POST /login/otp/verify
  ↓
Máximo 5 intentos → Auth::login → session()->regenerate()
  ↓
Toast y misma redirección por rol del login con contraseña
```

Cada envío reemplaza el registro OTP del usuario, por lo que el código anterior deja de funcionar. Un código correcto se consume; uno expirado o con cinco fallos se elimina. El usuario debe esperar 60 segundos antes de solicitar otro envío.

### Cerrar sesión

```
Usuario autenticado
  ↓
POST /logout
  ↓
AuthenticatedSessionController@destroy
  ↓
Auth::logout + session invalidate + regenerateToken
  ↓
Inertia::clearHistory + Inertia::location → /login
```

Al recargar el navegador, **Atrás** vuelve a pedir la URL privada al servidor; `auth` redirige a `/login` en lugar de mostrar la página cacheada.

Tras iniciar sesión ocurre lo inverso: `Inertia::clearHistory` y `guest` + `nocache` impiden volver al formulario de login.

### Recuperación de contraseña (relacionado)

La recuperación se inicia en `Auth/Login.jsx`. La opción **Restablecer contraseña** reutiliza el correo y solicita un enlace; no usa el código OTP para cambiar la contraseña. `GET /forgot-password` redirige a Login.

Documentación completa del flujo (solicitud de enlace, correo, WhatsApp, nueva contraseña y redirect de vuelta a login): [recuperacion-contrasena.md](./recuperacion-contrasena.md).

---

## Referencias y pruebas

- [Rutas web](../../routes/web.php), [controlador de sesión](../../app/Http/Controllers/Auth/AuthenticatedSessionController.php), [Login.jsx](../../resources/js/Pages/Auth/Login.jsx) y [servicio OTP](../../app/Services/LoginOtpService.php).
- [AuthenticationTest](../../tests/Feature/Auth/AuthenticationTest.php) cubre, entre otros, contraseña inválida, cuenta inactiva, cambio de cuenta, destinos de admin/TC/doctor y logout. [LoginOtpTest](../../tests/Feature/Auth/LoginOtpTest.php) comprueba canales enmascarados, envíos simulados, hash, expiración, reenvío, agotamiento y consumo. Estas pruebas no acreditan entrega real de mensajes ni navegación en un navegador.

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/AuthenticatedSessionController.php` | Vista login, store, logout y redirecciones por rol |
| `app/Http/Controllers/Auth/LoginOtpController.php` | Consulta de canales, envío y verificación OTP |
| `app/Http/Requests/Auth/LoginRequest.php` | Reglas, intento de login, rate limiting |
| `app/Services/LoginOtpService.php` | Generación, hash, entrega, expiración e intentos OTP |
| `app/Services/PostLoginRedirector.php` | Destino compartido por rol para ambos métodos y para `guest` |
| `app/Http/Middleware/PreventBrowserCache.php` | `Cache-Control: no-store` para no reutilizar HTML con **Atrás** |
| `app/Models/LoginOtp.php` | Código temporal único asociado al usuario |
| `resources/js/Pages/Auth/Login.jsx` | UI split-screen, formulario Inertia |
| `resources/js/Components/auth/OtpCodeInput.jsx` | Entrada accesible de seis dígitos |
| `resources/views/emails/login-otp.blade.php` | Plantilla HTML del correo OTP |
| `app/Mail/LoginOtpMail.php` | Mailable que envía la plantilla |
| `routes/web.php` | `GET login` (`guest` + `nocache`); `POST login` y OTP solo `nocache`; `logout` (`auth` + `nocache`) |
| `lang/es/auth.php` | Mensajes de credenciales incorrectas y bloqueo |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/login` | `login` | `guest`, `nocache` |
| POST | `/login` | — | `nocache` |
| POST | `/login/otp/channels` | `login.otp.channels` | `nocache` |
| POST | `/login/otp/send` | `login.otp.send` | `nocache` |
| POST | `/login/otp/verify` | `login.otp.verify` | `nocache` |
| POST | `/logout` | `logout` | `auth`, `nocache` |

---

## Datos del formulario

| Campo | Frontend | Backend | Notas |
| --- | --- | --- | --- |
| `email` | Obligatorio, type email | `required`, `email` | Errores en clave `email` |
| `password` | Obligatorio | `required`, `string` | Se limpia en cliente tras enviar (`onFinish`) |
| `remember` | Checkbox | `nullable`, `boolean` | Enviado como `1` o `0` vía `transform` de Inertia |

### Props de página (no formulario)

| Prop | Origen | Uso en UI |
| --- | --- | --- |
| `canResetPassword` | `Route::has('password.request')` | Habilita la entrada de asistencia dentro de Login |
| `status` | `session('status')` | Mensaje flash de éxito (ej. tras reset de contraseña) |

---

## Reglas de negocio

### Autenticación

- Se acepta **correo + contraseña** o **OTP** del guard `web`, únicamente para usuarios con `estado = true`.
- Si el correo no corresponde a ninguna cuenta: mensaje en `email` (`auth.not_found`), «Esta cuenta no existe.» El mismo aviso aparece en el login con contraseña y al pedir canales OTP.
- Credenciales inválidas o cuenta inactiva: mensaje en `email` (`auth.failed` en contraseña; texto genérico en OTP), sin revelar si la cuenta está desactivada.
- Tras login correcto se **regenera la sesión** para mitigar fijación de sesión y se limpia el historial Inertia (`clearHistory`) para que **Atrás** no vuelva al formulario.
- El OTP se persiste como hash y no se devuelve al navegador. No se registra explícitamente como campo en el servicio OTP; el servicio WhatsApp sí registra respuestas del proveedor (ver [límites de mensajería](./whatsapp-registro.md#límites)).
- El OTP no marca el correo como verificado y no se aplica al login de la API móvil.

### Recordar sesión

- Si `remember` es verdadero, Laravel usa cookie persistente del guard web.

### Mensaje flash (`status`)

- Tras un **reset de contraseña** exitoso, `NewPasswordController` redirige a login con `->with('status', trans('passwords.reset'))`. Ese texto se muestra con el toast de esquina.
- Si el padre acaba de eliminar su cuenta, el login recibe `cuentaEliminada`. No es un toast: es un SweetAlert2 centrado, «Cuenta eliminada exitosamente».

### Rate limiting

- Máximo **5 intentos fallidos** por combinación `email|IP` (`LoginRequest::throttleKey`).
- Al superar el límite: evento `Lockout` y mensaje `auth.throttle` con segundos/minutos restantes.
- Un login exitoso **limpia** el contador de intentos.
- La consulta de canales OTP admite 10 solicitudes por minuto por `email|IP`.
- El envío OTP admite uno cada 60 segundos por `user|IP`.
- Cada código tiene su propio contador de 5 verificaciones incorrectas, independiente del límite de contraseña.

### Redirección post-login

| Condición | Destino |
| --- | --- |
| `user.is_admin` | URL solicitada antes del login (`url.intended`), o `dashboard` |
| `user.isEncargado()` | `dashboard-encargado` |
| `user.rol === 3` | `dashboard-tc` (o URL intended si empieza por `/dashboard-tc`) |
| `user.rol === 4` | `dashboard-doctor` (misma lógica con prefijo permitido) |
| Apoderado / resto | `/` (home) |

El mismo destino (sin `url.intended`) se usa cuando un usuario ya autenticado abre `/login` o `/forgot-password` (`PostLoginRedirector::homeFor`).

---

## Decisiones técnicas

**Fecha:** Julio 2026

### FormRequest dedicado (`LoginRequest`)

**Por qué:** Centraliza validación, `Auth::attempt` y throttling fuera del controlador, al estilo Breeze.

**Alternativa descartada:** Validar y autenticar directamente en `AuthenticatedSessionController@store`.

### `remember` como `1` / `0` desde React

**Por qué:** Evita ambigüedad entre booleano JSON y valores que Laravel interpreta de forma distinta en formularios.

### Panel promocional solo en desktop

**Por qué:** Prioriza usabilidad en pantallas pequeñas; el formulario ocupa todo el alto útil.

### Sin endpoint API para login web

**Por qué:** La intranet usa sesión Inertia; el login móvil/API vive en rutas separadas (`routes/api.php`) si aplica.

### Historial Inertia y cambio de cuenta

**Fecha:** Agosto 2026

**Por qué:** Inertia guarda `/login` en el historial. **Atrás** restaura el formulario sin consultar al servidor, con la sesión anterior todavía activa. Si `POST /login` usa `guest`, Laravel ignora las credenciales nuevas y redirige con el usuario que ya estaba logueado.

**Qué se hace:** `GET /login` sigue con `guest`. El POST (contraseña y OTP) no usa `guest`, para que `Auth::attempt` / `Auth::login` sustituyan al usuario. En el cliente, `replace: true` (contraseña) y `location.replace` (OTP) quitan `/login` del historial. Tras logout, `Inertia::location` recarga el navegador.

**Alternativa descartada:** Dejar `guest` también en el POST (impide cambiar de cuenta) o cerrar sesión antes de validar (un intento fallido dejaría al usuario deslogueado).

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Correo sin cuenta registrada | Error `auth.not_found` en `email` y toast «Esta cuenta no existe»; incrementa el rate limiter |
| Correo o contraseña incorrectos | Error en `email` (`auth.failed`), incremento de rate limiter |
| Usuario con `estado = false` | Se rechaza el acceso con el error genérico (no se dice que la cuenta no existe) y se incrementa el rate limiter |
| Demasiados intentos | Bloqueo temporal, mensaje con tiempo de espera |
| Código OTP incorrecto | Toast de error con intentos restantes |
| Código OTP expirado | Se elimina y se solicita uno nuevo |
| Quinto error OTP | Se invalida el código y se exige otro envío |
| Reenvío antes de 60 segundos | Respuesta 429 y contador visible |
| Falla correo/WhatsApp | Se elimina el OTP recién creado y se muestra toast |
| Usuario guest accede a ruta `auth` | Redirección a login (middleware) |
| Usuario autenticado visita `/login` | Middleware `guest` redirige al destino del rol |
| Login con otro usuario y sesión previa activa | El POST autentica al nuevo usuario y sustituye la sesión |
| Ruta `password.request` no registrada | Prop `canResetPassword: false`, oculta enlace de recuperación |
| Sesión expirada / CSRF | Recarga o nuevo token según configuración Laravel |

---

## Relación con otros módulos

- **Registro:** enlace a `register` bajo la tarjeta.
- **Registro de hijo:** tras registrarse un apoderado nuevo, el flujo de hijos no pasa por login (ver [register.md](./register.md)).
- **Políticas legales:** enlaces PDF en pie de página (privacidad y términos). No hay integración de reCAPTCHA en login ni registro.

---

## Límites

- Los mensajes distinguen correo inexistente de credenciales incorrectas y la consulta OTP muestra destinos enmascarados de cuentas activas. No es una respuesta uniforme frente a la enumeración de cuentas.
- OTP y contraseña son alternativas, no dos factores obligatorios. Solo la contraseña usa **Recordarme**.
- La entrega OTP es síncrona: depende del transporte de correo o de json.pe, no de un worker. Que el proveedor acepte el envío no prueba recepción.
