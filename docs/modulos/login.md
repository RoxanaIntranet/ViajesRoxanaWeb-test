# Módulo de inicio de sesión

## Objetivo

Permitir que usuarios registrados **accedan a la intranet** con correo y contraseña, con opción de sesión persistente (“Recordar”), recuperación de contraseña y redirección según el rol (admin, TC, doctor o apoderado).

---

## Descripción general

La pantalla de login usa un layout **split 60/40** en desktop (banner publicitario / formulario):

1. **Panel izquierdo** — Imagen promocional (`/imgs/login-hero.jpg`), visible solo desde `lg` en adelante.
2. **Panel derecho** — Fondo beige (`#F9F7F2`), tarjeta blanca con logo, mensaje de bienvenida, formulario (correo, contraseña, recordarme / olvidé contraseña), enlace a registro y aviso de confianza.

En móvil solo se muestra el panel del formulario.

El flujo de autenticación sigue el stack **Laravel Breeze + Inertia + React**: una sola petición `POST /login`, validación en `LoginRequest` y sesión web regenerada al éxito.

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

### Iniciar sesión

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
| `app/Http/Requests/Auth/LoginRequest.php` | Reglas, intento de login, rate limiting |
| `resources/js/Pages/Auth/Login.jsx` | UI split-screen, formulario Inertia |
| `routes/web.php` | Rutas `login`, `logout` (grupo guest) |
| `lang/es/auth.php` | Mensajes de credenciales incorrectas y bloqueo |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/login` | `login` | `guest` |
| POST | `/login` | — | `guest` |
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

- Solo se acepta **correo + contraseña** del guard `web` para usuarios con `estado = true`.
- Credenciales inválidas o cuenta inactiva: mensaje en `email` (`auth.failed`), sin revelar cuál condición falló.
- Tras login correcto se **regenera la sesión** para mitigar fijación de sesión.

### Recordar sesión

- Si `remember` es verdadero, Laravel usa cookie persistente del guard web.

### Mensaje flash (`status`)

- Tras un **reset de contraseña** exitoso, `NewPasswordController` redirige a login con `->with('status', trans('passwords.reset'))`.
- `Login.jsx` muestra el texto en verde bajo el título (mismo patrón que `ForgotPassword.jsx`).

### Rate limiting

- Máximo **5 intentos fallidos** por combinación `email|IP` (`LoginRequest::throttleKey`).
- Al superar el límite: evento `Lockout` y mensaje `auth.throttle` con segundos/minutos restantes.
- Un login exitoso **limpia** el contador de intentos.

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
