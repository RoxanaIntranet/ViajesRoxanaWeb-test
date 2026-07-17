# Módulo de Trazabilidad

## Objetivo

Notificar por WhatsApp a los padres inscritos en un **subgrupo** sobre la ubicación y el estado de sus hijos durante un viaje activo.

---

## Descripción general

El coordinador o administrador:

1. Entra a **Trazabilidad** y ve los subgrupos con viaje en curso hoy.
2. Elige un subgrupo y redacta un mensaje con su ubicación GPS.
3. Al confirmar, el sistema envía WhatsApp a cada **padre** (`users.rol = 1`) con hijos inscritos en ese subgrupo.
4. Se registra un evento en la tabla `trazabilidad` por cada hijo y una notificación en `notificaciones`.

**Ya no existe** el flujo por DNI/NFC (`/nfc/{dni}`) ni el escáner NFC del panel admin.

---



## Flujo del módulo

```
Admin / coordinador
        ↓
GET /trazabilidad
        ↓
TrazabilidadController@index
        ↓
Lista subgrupos activos (grupo con fechas que incluyen hoy)
        ↓
GET /trazabilidad/mensaje/{subgrupo}
        ↓
Formulario: mensaje + GPS + vista previa de padres
        ↓
POST /trazabilidad/mensaje/{subgrupo}
        ↓
Por cada padre inscrito:
  - WhatsAppService::enviarMensajeTrazabilidad()  → API json.pe
  - Notificacion (estado enviado / fallo)
  - Trazabilidad por cada hijo del padre en el subgrupo
```

---



## Archivos importantes


| Archivo                                           | Rol                                          |
| ------------------------------------------------- | -------------------------------------------- |
| `app/Http/Controllers/TrazabilidadController.php` | Lógica del módulo                            |
| `app/Models/Trazabilidad.php`                     | Modelo con `subgrupo_id`                     |
| `app/Services/WhatsAppService.php`                | Envío vía `WHATSAPP_TOKEN` / json.pe         |
| `resources/js/Pages/Trazabilidad/Index.jsx`       | Lista de subgrupos                           |
| `resources/js/Pages/Trazabilidad/Mensaje.jsx`     | Formulario de envío                          |
| `routes/web.php`                                  | Rutas admin bajo middleware `auth` + `admin` |


---



## Tablas relacionadas

- `trazabilidad` — historial de eventos (mensaje + GPS por hijo)
- `subgrupos` — unidad operativa del mensaje
- `grupos` — fechas del viaje
- `inscripciones` — vínculo hijo ↔ subgrupo ↔ padre (`usuario_id`)
- `users` — padres con `rol = 1` y campo `phone`
- `notificaciones` — registro del envío WhatsApp

---



## Reglas de negocio

1. Solo subgrupos **activos** cuyo grupo tenga `fecha_inicio <= hoy <= fecha_fin`.
2. Solo usuarios con **rol padre** (`rol = 1`) reciben WhatsApp.
3. El padre debe tener **teléfono** en `users.phone`.
4. Si un padre tiene varios hijos en el mismo subgrupo, recibe **un solo mensaje** con todos los nombres.
5. Se crea **un registro de trazabilidad por hijo**, aunque el WhatsApp sea uno por padre.
6. El mensaje de WhatsApp incluye enlace a Google Maps con las coordenadas GPS.

---



## Configuración WhatsApp (`.env`)

```env
WHATSAPP_API_URL=https://api.whatsapp.json.pe/send/text
WHATSAPP_TOKEN=tu_token_aqui
```

Sin `WHATSAPP_TOKEN`, el envío falla y la notificación queda en estado `fallo`.

---



## Rutas


| Método | Ruta                               | Nombre                        |
| ------ | ---------------------------------- | ----------------------------- |
| GET    | `/trazabilidad`                    | `trazabilidad.index`          |
| GET    | `/trazabilidad/mensaje/{subgrupo}` | `trazabilidad.mensaje`        |
| POST   | `/trazabilidad/mensaje/{subgrupo}` | `trazabilidad.enviar-mensaje` |


Prueba de API: `GET /probarwhatsapp/{numero}`

---



## API móvil (lectura)

- `GET /api/v1/endpoint/trazabilidad` — listado (filtros: `grupo_id`, `subgrupo_id`, `hijo_id`)
- `GET /api/v1/endpoint/trazabilidad/{id}` — detalle

Requiere autenticación Sanctum.

---



## Funcionalidades eliminadas

- Rutas públicas `/nfc/{dni}`, `/nfc/{dni}/confirmar`, `/nfc/{dni}/fichas`
- Escáner NFC admin (`Scanner.jsx`, `procesarEscaneo`)
- CRUD resource de trazabilidad (`create`, `edit`, `show`, etc.)
- Bulk insert al “configurar mensaje” sin enviar
- Dependencia de sesión `mensaje_notificacion`

---



## Relación con pulseras NFC

Las pulseras físicas usan `/pulsera/{token}` (ficha pública). Ese flujo es independiente de trazabilidad.

---



## Posibles errores


| Síntoma                   | Causa probable                                    |
| ------------------------- | ------------------------------------------------- |
| “No hay padres inscritos” | Inscripciones sin `usuario_id` con rol padre      |
| “Sin teléfono”            | `users.phone` vacío                               |
| WhatsApp no llega         | `WHATSAPP_TOKEN` inválido o API caída             |
| Lista vacía               | Ningún subgrupo activo con grupo en fechas de hoy |


---



## Futuras mejoras

- Permitir que el **Tour Coordinador** (`rol = 3`) envíe mensajes solo a sus subgrupos asignados.
- Historial de envíos por subgrupo en el panel.
- Reintentar envíos fallidos desde notificaciones.

