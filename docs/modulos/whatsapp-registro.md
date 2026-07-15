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
Validación Laravel (phone: 9 dígitos, único en users)
        ↓
User::create()  →  password hasheada en BD
        ↓
event(Registered)
        ↓
SendWelcomeEmailJob::dispatch()     [asíncrono, cola]
        ↓
WhatsAppService::enviarWhatsApp()   [síncrono, en la misma request]
        ↓
WhatsAppService::enviarTexto()        [cURL → json.pe]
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
| `app/Http/Controllers/Auth/RegisteredUserController.php` | Orquesta registro, email y WhatsApp. |
| `app/Services/WhatsAppService.php` | Construye mensajes y llama a la API externa. |
| `config/services.php` | Lee `WHATSAPP_API_URL` y `WHATSAPP_TOKEN` del `.env`. |
| `.env` / `.env.example` | Credenciales y URL del proveedor. |

---

## Tablas relacionadas

- **`users`**
  - `phone` — 9 dígitos sin código de país (ej. `987654321`). Validado como único.
  - `email` — usado como "usuario" en el mensaje de WhatsApp.
  - `password` — se guarda hasheada; la contraseña en texto plano solo existe en memoria durante la request.

---

## Reglas de negocio

1. El teléfono es **obligatorio** y debe tener exactamente **9 dígitos** (`regex:/^\d{9}$/`).
2. El teléfono debe ser **único** en la tabla `users`.
3. El mensaje de WhatsApp incluye la **contraseña en texto plano** porque el usuario acaba de elegirla y aún no puede recuperarla por otro canal de forma inmediata. Es el mismo criterio usado en inscripciones.
4. Si WhatsApp falla (token vacío, API caída, número inválido), **el registro no se revierte**. Solo se registra en logs.
5. El número se envía a json.pe en formato **E.164 sin `+`**: `51` + 9 dígitos → `51987654321`.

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

### ¿Por qué síncrono en registro y no Job?

- El email ya va en cola (`SendWelcomeEmailJob`).
- WhatsApp en registro se ejecuta en la misma request para simplificar el primer entregable.
- El `try/catch` garantiza que un timeout de la API no rompa el flujo.

**Mejora futura recomendada:** crear `SendWelcomeWhatsAppJob` simétrico al de email, pasando solo datos necesarios (nunca serializar contraseña en cola sin cifrar).

### ¿Por qué json.pe y no Factiliza?

Factiliza requería `instance_id` en la URL y tokens distintos por integración. json.pe usa un único endpoint `POST /send/text` con Bearer token, alineado con la documentación que tiene el equipo.

### Formato del teléfono

`formatPhoneE164()` en `WhatsAppService`:

- Quita caracteres no numéricos.
- Si no empieza con `51`, antepone el código de Perú.
- Asume operación principal en Perú (coherente con validación de 9 dígitos en registro).

---

## Punto de enganche en el controller

```php
// RegisteredUserController::store() — después de crear el usuario

WhatsAppService::enviarWhatsApp($user->phone, $user->email, $request->password);
```

Parámetros de `enviarWhatsApp($phone, $name, $password)`:

| Parámetro | En registro | Nota |
|-----------|-------------|------|
| `$phone` | `$user->phone` | 9 dígitos desde BD |
| `$name` | `$user->email` | Se muestra como "Usuario" en el mensaje |
| `$password` | `$request->password` | Texto plano **antes** del hash |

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
2. Ir a `/register`.
3. Usar un número de WhatsApp real (9 dígitos).
4. Completar el formulario.
5. Verificar mensaje en el teléfono y logs en `storage/logs/laravel.log`.

### 3. Qué buscar en logs

| Mensaje | Significado |
|---------|-------------|
| `Iniciando envío de WhatsApp (bienvenida)` | Request salió del servicio |
| `WhatsApp enviado exitosamente (bienvenida)` | HTTP 2xx de json.pe |
| `WhatsApp token no configurado` | Falta `WHATSAPP_TOKEN` |
| `Error en respuesta de API WhatsApp` | Token inválido, instancia desconectada o número mal formado |
| `No se pudo enviar WhatsApp de bienvenida tras el registro` | Excepción en el controller |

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

- [ ] Mover envío a `SendWelcomeWhatsAppJob` (cola, como el email).
- [ ] No enviar contraseña si el usuario ya existía (no aplica en registro).
- [ ] Respetar `marketing_accepted` si se decide no enviar WhatsApp sin consentimiento.
- [ ] Tests automatizados con mock de HTTP (hoy hay tests orientados a la API antigua en `InscripcionControllerTest`).
- [ ] Actualizar sección WhatsApp en `docs/flujo-sistema.md` (marcar integración como verificada).
