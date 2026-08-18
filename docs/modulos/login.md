# Módulo de inicio de sesión

## Objetivo

Permitir que usuarios registrados **accedan a la intranet** con correo y contraseña o con un código OTP temporal enviado por correo/WhatsApp, manteniendo recuperación de contraseña y redirección según el rol (admin, TC, doctor o apoderado).

---

## Descripción general

La pantalla de login usa un layout **split 60/40** en desktop (banner publicitario / formulario):

1. **Panel izquierdo** — Imagen promocional (`/imgs/login-hero.jpg`), visible solo desde `lg` en adelante.
2. **Panel derecho** — Fondo beige (`#F9F7F2`), tarjeta blanca con logo, mensaje de bienvenida, formulario (correo, contraseña, recordarme / olvidé contraseña), enlace a registro y aviso de confianza.

En móvil solo se muestra el panel del formulario.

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
Usuario → Ingresar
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
  - error: «No pudimos iniciar sesión» / «Revisa tu correo y contraseña e inténtalo de nuevo.»
  ↓
Redirección según rol:
  - is_admin → dashboard
  - rol 3 → dashboard-tc
  - rol 4 → dashboard-doctor
  - resto → /
```

### Iniciar sesión con código OTP

```
Usuario escribe correo
  ↓
POST /login/otp/channels
  ↓
Cuenta activa + destinos enmascarados guardados temporalmente en sesión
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
redirect → login
```

### Recuperación de contraseña (relacionado)

No forma parte del JSX de login, pero el enlace **Olvidé mi contraseña** apunta a `password.request` cuando la ruta existe (`canResetPassword`).

Documentación completa del flujo (solicitud de enlace, correo, WhatsApp, nueva contraseña y redirect de vuelta a login): [recuperacion-contrasena.md](./recuperacion-contrasena.md).

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/AuthenticatedSessionController.php` | Vista login, store, logout y redirecciones por rol |
| `app/Http/Controllers/Auth/LoginOtpController.php` | Consulta de canales, envío y verificación OTP |
| `app/Http/Requests/Auth/LoginRequest.php` | Reglas, intento de login, rate limiting |
| `app/Services/LoginOtpService.php` | Generación, hash, entrega, expiración e intentos OTP |
| `app/Services/PostLoginRedirector.php` | Destino compartido por rol para ambos métodos |
| `app/Models/LoginOtp.php` | Código temporal único asociado al usuario |
| `resources/js/Pages/Auth/Login.jsx` | UI split-screen, formulario Inertia |
| `resources/js/Components/auth/OtpCodeInput.jsx` | Entrada accesible de seis dígitos |
| `resources/views/emails/login-otp.blade.php` | Plantilla HTML del correo OTP |
| `app/Mail/LoginOtpMail.php` | Mailable que envía la plantilla |
| `routes/web.php` | Rutas `login`, `logout` (grupo guest) |
| `lang/es/auth.php` | Mensajes de credenciales incorrectas y bloqueo |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/login` | `login` | `guest` |
| POST | `/login` | — | `guest` |
| POST | `/login/otp/channels` | `login.otp.channels` | `guest` |
| POST | `/login/otp/send` | `login.otp.send` | `guest` |
| POST | `/login/otp/verify` | `login.otp.verify` | `guest` |
| POST | `/logout` | `logout` | `auth` |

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
| `canResetPassword` | `Route::has('password.request')` | Muestra enlace «Olvidé mi contraseña» |
| `status` | `session('status')` | Mensaje flash de éxito (ej. tras reset de contraseña) |

---

## Reglas de negocio

### Autenticación

- Se acepta **correo + contraseña** o **OTP** del guard `web`, únicamente para usuarios con `estado = true`.
- Credenciales inválidas o cuenta inactiva: mensaje en `email` (`auth.failed`), sin revelar cuál condición falló.
- Tras login correcto se **regenera la sesión** para mitigar fijación de sesión.
- El OTP se persiste solo como hash; nunca se devuelve al navegador ni se incluye como dato estructurado en logs.
- El OTP no marca el correo como verificado y no se aplica al login de la API móvil.

### Recordar sesión

- Si `remember` es verdadero, Laravel usa cookie persistente del guard web.

### Mensaje flash (`status`)

- Tras un **reset de contraseña** exitoso, `NewPasswordController` redirige a login con `->with('status', trans('passwords.reset'))`.
- `Login.jsx` muestra el texto en verde bajo el título (mismo patrón que `ForgotPassword.jsx`).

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
| `user.is_admin` | `route('dashboard')` |
| `user.rol === 3` | `dashboard-tc` (o URL intended si empieza por `/dashboard-tc`) |
| `user.rol === 4` | `dashboard-doctor` (misma lógica con prefijo permitido) |
| Apoderado / resto | `/` (home) |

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

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Correo o contraseña incorrectos | Error en `email`, incremento de rate limiter |
| Usuario con `estado = false` | Se rechaza el acceso con el mismo error genérico y se incrementa el rate limiter |
| Demasiados intentos | Bloqueo temporal, mensaje con tiempo de espera |
| Código OTP incorrecto | Toast de error con intentos restantes |
| Código OTP expirado | Se elimina y se solicita uno nuevo |
| Quinto error OTP | Se invalida el código y se exige otro envío |
| Reenvío antes de 60 segundos | Respuesta 429 y contador visible |
| Falla correo/WhatsApp | Se elimina el OTP recién creado y se muestra toast |
| Usuario guest accede a ruta `auth` | Redirección a login (middleware) |
| Ruta `password.request` no registrada | Prop `canResetPassword: false`, oculta enlace de recuperación |
| Sesión expirada / CSRF | Recarga o nuevo token según configuración Laravel |

---

## Relación con otros módulos

- **Registro:** enlace a `register` bajo la tarjeta.
- **Registro de hijo:** tras registrarse un apoderado nuevo, el flujo de hijos no pasa por login (ver [register.md](./register.md)).
- **Políticas legales:** enlaces PDF en pie de página (privacidad y términos). No hay integración de reCAPTCHA en login ni registro.

---

## Futuras mejoras

- Extraer panel promocional compartido con `Register.jsx` (componente único).
- Textos de promoción configurables (fecha límite, porcentaje) desde backend o `.env`.
- Mostrar banner compacto con imagen hero en móvil.
- Unificar estilo de `Login.jsx` (indentación del import) con el resto de páginas Auth.
