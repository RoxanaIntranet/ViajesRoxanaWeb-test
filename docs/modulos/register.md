# Módulo de registro

> **WhatsApp y correo de bienvenida:** [whatsapp-registro.md](./whatsapp-registro.md).

## Objetivo

Permitir que un **apoderado** cree su cuenta en la intranet con datos personales, documento, fecha de nacimiento, teléfono internacional y parentesco con el alumno; completar contraseña y consentimientos legales; y quedar **logueado** para continuar con el registro del primer hijo.

---

## Descripción general

Antes de mostrar el registro, el visitante debe validar un código existente de `grupos.codigo`. La autorización se conserva temporalmente en la sesión y no se guarda en `users`.

El registro se presenta en **dos pasos** tras la validación del código (UX en una sola pantalla; el alta es un solo `POST`, y **Continuar** consulta unicidad sin crear usuario):

| Paso | Contenido |
| --- | --- |
| **1** | Nombre, correo, tipo y número de documento, parentesco, fecha de nacimiento, teléfono (código de país + número, fila completa). Botón **Continuar** con validación en cliente y unicidad en servidor. |
| **2** | Contraseña, confirmación, checkboxes (privacidad, términos, marketing opcional). **Volver** / **Crear cuenta**. |

Layout desktop:

- **Izquierda:** formulario (fondo `#F9F7F2`, tarjeta blanca, indicador 1—2).
- **Derecha:** panel promocional con `/imgs/login-hero.jpg` (igual criterio que login, pero imagen a la derecha).

Tras crear el usuario, el sistema encola en segundo plano (no bloquean el registro si fallan):

- `SendWelcomeEmailJob` — correo de bienvenida.
- `SendWelcomeWhatsAppJob` — WhatsApp al teléfono guardado.

---

## Flujo del módulo

### Mostrar formulario

```
Visitante
  ↓
GET /register
  ↓
¿Código de grupo verificado en sesión?
  ↓ no
Formulario de vinculación (código de institución)
  ↓
POST /register/verify-group
  ↓
Código existente → sesión registration_group_id
  ↓
GET /register
  ↓
RegisteredUserController@create
  ↓
Inertia: Auth/Register.jsx
```

### Paso 1 (cliente + unicidad en servidor)

```
Usuario completa datos → Continuar
  ↓
validateStep1() en Register.jsx (formato y vacíos)
  ↓
Fallo de formato → toast error («Hay campos incompletos») + errores en campos
  ↓
OK de formato → POST /register/check-step-1
  ↓
RegisteredUserController@checkStep1 (mismas reglas de unicidad que el alta)
  ↓
Email, DNI o teléfono ya usados → 422, el padre se queda en el paso 1
  toast «No se pudo completar el registro» + mensaje del campo
  («El campo correo electrónico ya ha sido registrado.»)
  ↓
Datos libres → toast éxito («¡Datos guardados correctamente!») + step = 2
```

No se crea usuario ni borrador. El `POST` solo consulta si correo, documento y teléfono ya existen.

Otros toasts de error reutilizan el mismo diseño:

- Datos duplicados (email/DNI/teléfono) → «No se pudo completar el registro» (también en **Crear cuenta** si hay carrera entre dos altas)
- Fallo de red/servidor → «Error de conexión»

### Registro definitivo

```
Usuario → Crear cuenta (paso 2)
  ↓
POST /register (todos los campos del useForm)
  ↓
RegisteredUserController@store (validación Laravel)
  ↓
User::create + Hash::password
  ↓
event(Registered)
  ↓
Jobs: email + WhatsApp (try/catch, log si falla)
  ↓
Auth::login($user)
  ↓
Redirect:
  - apoderado → /?registrar_hijo=1
  - flash `registration_toast` (título + texto; incluye marketing si aceptó)
  ↓
Welcome.jsx muestra toast SweetAlert2 tras la transición (~450ms)
```

### Errores de validación (servidor)

```
422 ValidationException
  ↓
Inertia devuelve errors al formulario
  ↓
useEffect en Register.jsx:
  - errores en campos paso 1 → step = 1
  - solo errores paso 2 → step = 2
```

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/Auth/RegisteredUserController.php` | Vista, validación, creación de usuario, login, flash toast y redirect |
| `resources/js/Pages/Auth/Register.jsx` | Formulario de código previo y wizard de 2 pasos, validación cliente, UI |
| `resources/js/Pages/Welcome.jsx` | Toast post-registro con SweetAlert2 tras la transición |
| `app/Http/Middleware/HandleInertiaRequests.php` | Comparte `flash.registration_toast` (y otros flash) a Inertia |
| `app/Jobs/SendWelcomeEmailJob.php` | Correo post-registro |
| `app/Jobs/SendWelcomeWhatsAppJob.php` | WhatsApp post-registro |
| `app/Models/User.php` | Modelo y casts (`tipo_doc`, `parentesco`, `fecha_nacimiento`, flags legales) |
| `routes/web.php` | `GET/POST register` y `POST register/check-step-1` (middleware `guest`) |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/register` | `register` | `guest`, `nocache` |
| POST | `/register/verify-group` | `register.verify-group` | `guest`, `nocache` |
| POST | `/register/check-step-1` | `register.check-step-1` | `guest`, `nocache` |
| POST | `/register` | — | `guest`, `nocache` |

---

## Campos y persistencia (`users`)

| Campo formulario | Columna / destino | Validación backend (resumen) |
| --- | --- | --- |
| `name` | `name` | required, max 255 |
| `email` | `email` | required, email, unique users |
| `phone_country_code` + `phone` | `phone` (concatenado, solo dígitos) | código 1–4 dígitos; número 6–15 dígitos; **unique** en `phone` |
| `tipo_doc` | `tipo_doc` | integer `1`, `2`, `3` |
| `dni` | `dni` | DNI (`1`): solo dígitos; carnet (`2`) y pasaporte (`3`): alfanumérico; max 25, unique users |
| `parentesco` | `parentesco` | integer `1`–`8` |
| `fecha_nacimiento` | `fecha_nacimiento` | required, date, anterior a hoy, posterior a 1900-01-01 |
| `password` | `password` (hashed) | min 8, mayúscula, número, confirmed |
| `password_confirmation` | — | debe coincidir con `password` |
| `privacy_policy_accepted` | `privacy_policy_accepted` | accepted |
| `terms_accepted` | `terms_accepted` | accepted |
| `marketing_accepted` | `marketing_accepted` | boolean, opcional |

### Fecha de nacimiento

En el paso 1 ocupa la celda al lado de parentesco. El teléfono pasa a la fila siguiente a ancho completo (código de país + número).

Se guarda como `date` (`YYYY-MM-DD`). Debe ser anterior a hoy. Las cuentas creadas antes de este campo pueden tenerlo nulo.

### Teléfono internacional

El formulario muestra **código de país** y **número local** por separado.

Ejemplo Perú: `51` + `987654321` → se guarda `51987654321`.

Si el envío de WhatsApp falla, el registro **igual se completa** (ver [whatsapp-registro.md](./whatsapp-registro.md)).

### Tipo de documento (`tipo_doc`)

| Valor | Significado |
| --- | --- |
| `1` | DNI |
| `2` | Carnet de extranjería |
| `3` | Pasaporte |

### Parentesco con el alumno (`parentesco`)

| Valor | Etiqueta |
| --- | --- |
| `1` | Padre |
| `2` | Madre |
| `3` | Apoderado |
| `4` | Tutor(a) |
| `5` | Abuelo(a) |
| `6` | Tío(a) |
| `7` | Hermano(a) |
| `8` | Otros |

---

## Reglas de negocio

### Contraseña

- **Frontend:** lista dinámica bajo el campo con check verde o equis roja: mínimo 8 caracteres, al menos una mayúscula y al menos un número.
- **Frontend:** botón **Crear cuenta** deshabilitado hasta cumplir reglas, coincidir confirmación y aceptar privacidad + términos.
- **Frontend:** si la confirmación no coincide, mensaje **“Las contraseñas no coinciden”** debajo del segundo campo (sin esperar al servidor).
- **Backend:** `min:8`, `regex:/[A-Z]/` y `regex:/\d/` con mensajes personalizados en español.

### Consentimientos

- Privacidad y términos son **obligatorios** (`accepted`).
- Marketing es **opcional** (`marketing_accepted`).

### Post-registro

- Login automático del usuario creado.
- Apoderado típico redirigido a **`/?registrar_hijo=1`** para abrir el flujo del primer hijo en home.
- Flash `registration_toast` con título **«¡Cuenta creada con éxito!»** y texto base sobre iniciar sesión; si `marketing_accepted` es verdadero, se añade la frase de promociones y novedades.
- `Welcome.jsx` muestra ese mensaje con `showToast` / diseño success unificado (SweetAlert2 toast en esquina + barra de carga) **después** de la transición de pantalla.

### Unicidad

- Correo, DNI y teléfono completo no pueden repetirse en `users`.
- El aviso («El campo :attribute ya ha sido registrado.») se muestra al pulsar **Continuar**, no al crear la cuenta. El alta vuelve a validar por si dos personas usan el mismo dato a la vez.

### Código de grupo previo

- El código debe existir en `grupos.codigo`; cualquier código existente permite continuar, incluso si el grupo está inactivo.
- El grupo solo habilita la sesión actual mediante `registration_group_id`; no se asocia ni se persiste en el usuario.
- El backend exige la sesión tanto para mostrar el wizard como antes de crear la cuenta, evitando omitir la pantalla desde el navegador.

---

## Decisiones técnicas

**Fecha:** Julio 2026

### Wizard en frontend, un solo POST de alta

**Por qué:** Mejora UX sin guardar borradores en servidor; `useForm` mantiene todo el payload entre pasos.

**Alternativa descartada:** `POST` por paso con sesión temporal. Más complejidad y riesgo de abandono a medias en BD.

### Unicidad al Continuar (`POST /register/check-step-1`)

**Fecha:** Septiembre 2026

**Por qué:** Correo, documento y teléfono duplicados solo los conoce el servidor. Si se validan al **Crear cuenta**, el padre ya llenó contraseña y consentimientos. El check no crea usuario: solo reutiliza las reglas del paso 1 y responde 422 o deja pasar al paso 2.

**Alternativa descartada:** Seguir validando unicidad solo en el `POST` final. El padre veía el aviso tarde y volvía al paso 1.

### Validación doble (formato en cliente, unicidad y alta en servidor)

**Por qué:** Feedback inmediato de vacíos y formato al pulsar **Continuar**; Laravel confirma unicidad en ese mismo clic y vuelve a ser la fuente de verdad al crear el usuario.

### Panel promocional a la derecha

**Por qué:** Simetría con login (imagen opuesta al formulario) y más espacio horizontal para la grilla del paso 1.

### Jobs de bienvenida en try/catch

**Por qué:** Fallos de cola o proveedor externo no deben impedir el alta ni dejar al usuario sin sesión.

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Email, DNI o teléfono duplicado | 422 en **Continuar** (`check-step-1`); mensaje en el campo y toast; el padre no pasa al paso 2. El alta final repite la regla |
| Contraseña sin mayúscula o &lt; 8 caracteres | 422 en `password`; usuario permanece en paso 2 |
| Confirmación distinta | Bloqueo en frontend; Laravel también valida `confirmed` |
| Privacidad/términos no marcados | Botón deshabilitado; backend `accepted` |
| Código de institución vacío o inexistente | No habilita el registro; muestra «Código de institución inválido. Verifícalo e inténtalo nuevamente.» |
| POST directo a registro sin código validado | Rechazado por el backend; no se crea usuario |
| Usuario ya autenticado visita `/register` | Middleware `guest` redirige al destino del rol |
| Fallo al encolar email/WhatsApp | Log en `storage/logs`; registro y login OK |

---

## Relación con otros módulos

- **Login:** enlace “Inicia sesión” bajo la tarjeta ([login.md](./login.md)).
- **Home / hijos:** query `registrar_hijo=1` tras registro de apoderado.
- **WhatsApp:** detalle operativo en [whatsapp-registro.md](./whatsapp-registro.md).

---

## Futuras mejoras

- Componente compartido `AuthPromoPanel` con login.
- Reglas de contraseña alineadas con reset de contraseña; ver [recuperacion-contrasena.md](./recuperacion-contrasena.md).
- Guardar progreso del paso 1 en `sessionStorage` por si el usuario recarga la página.
- Internacionalización de placeholders y mensajes de `step1Errors` vía `lang/es`.

trabajo en una agencia de viaje en la cual me pagan 2000 soles, me gusta el trabajo ya que es remoto pero tambien como se aprovechan haciendome trabajar horas extras, y no me dan ningun beneficio de planilla, siento que deberia ganar mas por mi experiencia, tu que me recomiendas, que debo decirle

