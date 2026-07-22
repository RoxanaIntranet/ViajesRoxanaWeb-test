# WhatsApp en el registro de usuarios

## Objetivo

Cuando un padre de familia se registra en la intranet, el sistema le envía un **mensaje de WhatsApp de bienvenida** con:

- Confirmación de que el registro fue exitoso.
- Sus credenciales de acceso (email y contraseña).
- Link a la plataforma.

Esto complementa el correo de bienvenida (`SendWelcomeEmailJob`). El WhatsApp **no es obligatorio para completar el registro**: si falla, el usuario igual queda creado y logueado.

---

## Descripción general

El flujo es **100% backend**. El frontend solo recolecta el teléfono; no llama a la API de WhatsApp directamente.

Proveedor actual: **[json.pe API WhatsApp](https://docs.json.pe/api-whatsapp/endpoint/enviar-texto)**.

> **Contexto histórico:** antes el proyecto usaba Factiliza (`apiwsp.factiliza.com`) y en un método Wazend. Todo fue unificado en json.pe mediante `WhatsAppService::enviarTexto()`.

---

## Flujo del módulo

```
Padre completa formulario (Register.jsx)
        ↓
POST /register
        ↓
RegisteredUserController::store()
        ↓
Validación Laravel (phone_country_code + phone local → E.164 en users.phone)
        ↓
User::create()  →  password hasheada en BD
        ↓
event(Registered)
        ↓
SendWelcomeEmailJob::dispatch()        [asíncrono, cola]
        ↓
SendWelcomeWhatsAppJob::dispatch()     [asíncrono, cola]
        ↓
WhatsAppService::enviarWhatsApp()      [worker de cola]
        ↓
WhatsAppService::enviarTexto()         [cURL → json.pe]
        ↓
POST https://api.whatsapp.json.pe/send/text
        ↓
Auth::login() + redirect
```

---

## Archivos importantes

| Archivo | Rol |
|---------|-----|
| `resources/js/Pages/Auth/Register.jsx` | Formulario Inertia. Envía `phone` (9 dígitos, solo números). |
| `routes/web.php` | Rutas `GET/POST register` y ruta de prueba `/probarwhatsapp/{numero}`. |
| `app/Http/Controllers/Auth/RegisteredUserController.php` | Orquesta registro y encola email/WhatsApp. |
| `app/Jobs/SendWelcomeWhatsAppJob.php` | Job en cola que envía el WhatsApp de bienvenida. |
| `app/Services/WhatsAppService.php` | Construye mensajes y llama a la API externa. |
| `config/services.php` | Lee `WHATSAPP_API_URL` y `WHATSAPP_TOKEN` del `.env`. |
| `.env` / `.env.example` | Credenciales y URL del proveedor. |

---

## Tablas relacionadas

- **`users`**
  - `phone` — número internacional sin `+` (ej. `51987654321`, `34612345678`). Se forma con `phone_country_code` + número local del formulario.
  - `email` — usado como "usuario" en el mensaje de WhatsApp.
  - `password` — se guarda hasheada; la contraseña en texto plano solo existe en memoria durante la request.

---

## Reglas de negocio

1. El teléfono es **obligatorio**: código de país (1–4 dígitos) + número local (6–15 dígitos).
2. El teléfono completo debe ser **único** en la tabla `users`.
3. El mensaje de WhatsApp usa el número ya guardado en formato internacional.
4. Si WhatsApp falla (token vacío, API caída, número inválido), **el registro no se revierte**. Solo se registra en logs.
5. El número se envía a json.pe en formato **E.164 sin `+`**, por ejemplo `51987654321`.

---

## Integración con json.pe

### Endpoint

```
POST https://api.whatsapp.json.pe/send/text
Authorization: Bearer {WHATSAPP_TOKEN}
Content-Type: application/json

{
  "number": "51987654321",
  "text": "mensaje..."
}
```

Documentación oficial: https://docs.json.pe/api-whatsapp/endpoint/enviar-texto

### Configuración requerida (`.env`)

```env
WHATSAPP_API_URL=https://api.whatsapp.json.pe/send/text
WHATSAPP_TOKEN=tu-token-del-panel-json-pe
```

Después de cambiar `.env`:

```bash
php artisan config:clear
```

### Requisito operativo

La **instancia de WhatsApp** debe estar conectada en el panel de json.pe (QR o pairing code). Sin sesión activa, la API puede responder error aunque el token sea válido.

---

## Decisiones técnicas

**Fecha:** julio 2026

### ¿Por qué un `WhatsAppService` centralizado?

Varios módulos envían WhatsApp (registro, inscripción, equipaje, trazabilidad). Un solo método privado `enviarTexto()` evita duplicar cURL, logging y formato de teléfono.

### ¿Por qué Job en cola?

- El email ya va en cola (`SendWelcomeEmailJob`).
- WhatsApp usa el mismo patrón con `SendWelcomeWhatsAppJob` para no bloquear la respuesta del registro.
- El job serializa solo el `User` (teléfono y email); no se guarda la contraseña en la cola.
- Si la API tarda o falla, el usuario ya quedó registrado y logueado.

### ¿Por qué json.pe y no Factiliza?

Factiliza requería `instance_id` en la URL y tokens distintos por integración. json.pe usa un único endpoint `POST /send/text` con Bearer token, alineado con la documentación que tiene el equipo.

### Formato del teléfono

`formatPhoneE164()` en `WhatsAppService`:

- Quita caracteres no numéricos.
- Si el número tiene **9 dígitos**, asume celular peruano legacy y antepone `51`.
- Si ya incluye código de país (registro nuevo), lo devuelve tal cual.

---

## Punto de enganche en el controller

```php
// RegisteredUserController::store() — después de crear el usuario

SendWelcomeWhatsAppJob::dispatch($user);
```

El job llama a `WhatsAppService::enviarWhatsApp($phone, $name)`:

| Parámetro | En registro | Nota |
|-----------|-------------|------|
| `$phone` | `$user->phone` | 9 dígitos desde BD |
| `$name` | `$user->email` | Se muestra como "Usuario" en el mensaje |

---

## Cómo probar

### 1. Ruta de prueba (sin registrar usuario)

```
GET /probarwhatsapp/{numero}
```

Ejemplo: `http://localhost:8000/probarwhatsapp/987654321`

Usa `enviarMensajeTrazabilidad()` con un mensaje fijo de prueba. Sirve para validar token, instancia y conectividad.

### 2. Registro real

1. Configurar `WHATSAPP_TOKEN` en `.env`.
2. Tener un worker de colas activo (requerido para Jobs):

```bash
php artisan queue:work
```

3. Ir a `/register`.
4. Usar un número de WhatsApp real (9 dígitos).
5. Completar el formulario.
6. Verificar mensaje en el teléfono y logs en `storage/logs/laravel.log`.

### 3. Qué buscar en logs

| Mensaje | Significado |
|---------|-------------|
| `Iniciando envío de WhatsApp (bienvenida)` | Request salió del servicio |
| `WhatsApp enviado exitosamente (bienvenida)` | HTTP 2xx de json.pe |
| `WhatsApp token no configurado` | Falta `WHATSAPP_TOKEN` |
| `Error en respuesta de API WhatsApp` | Token inválido, instancia desconectada o número mal formado |
| `No se pudo encolar WhatsApp de bienvenida tras el registro` | Excepción al encolar el job |
| `No se pudo enviar WhatsApp de bienvenida tras el registro` | Excepción en el worker del job |

---

## Posibles errores

| Síntoma | Causa probable | Acción |
|---------|----------------|--------|
| Registro OK, sin WhatsApp | `WHATSAPP_TOKEN` vacío | Revisar `.env` y `config:clear` |
| HTTP 401 | Token incorrecto o expirado | Regenerar en panel json.pe |
| HTTP 400 | Número mal formado | Verificar 9 dígitos y prefijo `51` |
| Timeout | API lenta o red | Revisar logs; considerar Job en cola |
| Usuario no recibe pero log dice éxito | Instancia WhatsApp desconectada | Reconectar en panel json.pe |

---

## Relación con otros flujos de WhatsApp

`WhatsAppService` también lo usan (mismo `enviarTexto()`):

- `InscripcionController` — bienvenida y confirmación de inscripción.
- `EquipajeController` — notificación de equipaje registrado.
- `TrazabilidadController` — alertas a padres.

El **registro público** (`/register`) es independiente de inscripción: crea solo el usuario apoderado, sin hijo ni paquete asociado aún.

---

## Seguridad y cumplimiento

- **No commitear** `WHATSAPP_TOKEN` en el repositorio.
- El mensaje envía contraseña por WhatsApp (canal ya considerado en el diseño del producto).
- Los logs registran teléfono y respuesta de API; evitar loguear el cuerpo completo del mensaje en producción si contiene credenciales sensibles (hoy `enviarTexto` loguea longitud, no el texto).

---

## Futuras mejoras

- [x] Mover envío a `SendWelcomeWhatsAppJob` (cola, como el email).
- [ ] No enviar contraseña si el usuario ya existía (no aplica en registro).
- [ ] Respetar `marketing_accepted` si se decide no enviar WhatsApp sin consentimiento.
- [ ] Tests automatizados con mock de HTTP (hoy hay tests orientados a la API antigua en `InscripcionControllerTest`).
- [ ] Actualizar sección WhatsApp en `docs/flujo-sistema.md` (marcar integración como verificada).
