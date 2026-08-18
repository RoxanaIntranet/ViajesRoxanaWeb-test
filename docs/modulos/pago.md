# Módulo de Pagos

> **Guía para quien usa el sistema:** [pago-guia-usuario.md](./pago-guia-usuario.md) (flujo paso a paso, sin tecnicismos).

## Objetivo

Registrar y controlar las **obligaciones de pago** que la agencia tiene con proveedores (bus, aerolínea, etc.) por cada **grupo de viaje**, incluyendo vencimiento, prioridad y seguimiento de abonos parciales mediante cuotas.

---

## Descripción general

El módulo tiene dos niveles:

1. **Pago (`pagos`)** — Una fila representa una deuda con un proveedor. Guarda el monto total a pagar, la moneda, la fecha de vencimiento, el número de cuota del plan (`numero_cuota`) y el estado general (Pagado / No pagado).

2. **Cuotas (`pago_cuotas`)** — Subtabla de **abonos parciales** contra un pago. Cada cuota registra fecha, monto y descripción. Desde la lista de pagos, el botón verde **Cuotas** abre un modal con:
   - Resumen: **Total**, **Pagado**, **Falta**
   - Formulario para registrar un nuevo abono
   - Tabla con las cuotas ya registradas (con opción de eliminar)

> **Importante:** `numero_cuota` en `pagos` indica la posición de esa obligación dentro de un plan (ej. cuota 2 de 5). **No** es lo mismo que los abonos parciales de `pago_cuotas`.

La **prioridad** (`alta`, `media`, `baja`) se calcula automáticamente según los días restantes hasta `fecha_vencimiento` y se sincroniza al listar pagos.

---

## Flujo del módulo

### CRUD de pagos

```
Admin
  ↓
GET /pagos
  ↓
PagoController@index
  ↓
Pago (with grupo, creator, cuotas)
  ↓
Pagos/Index.jsx
  ↓
Modal PagoFormModal → POST/PUT pagos
```

### Registro de cuotas

```
Admin → botón Cuotas en fila
  ↓
PagoCuotasModal.jsx (datos del pago + cuotas eager-loaded)
  ↓
POST /pagos/{pago}/cuotas
  ↓
PagoCuotaController@store
  ↓
PagoCuota::create()
  ↓
Pago::syncEstadoFromCuotas()
  ↓
Redirect pagos.index → reload parcial en frontend
```

### Eliminación de cuota

```
Admin → eliminar cuota en modal
  ↓
DELETE /pagos/{pago}/cuotas/{pagoCuota}
  ↓
PagoCuotaController@destroy
  ↓
PagoCuota::delete()
  ↓
Pago::syncEstadoFromCuotas()
```

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/PagoController.php` | Listado, filtros, CRUD de pagos |
| `app/Http/Controllers/PagoCuotaController.php` | Registrar y eliminar cuotas |
| `app/Models/Pago.php` | Modelo principal, prioridad, relación cuotas, sync de estado |
| `app/Models/Proveedor.php` | Catálogo de proveedores para el select del formulario |
| `app/Models/PagoCuota.php` | Modelo de abonos parciales |
| `database/migrations/2026_07_17_132700_create_pagos_table.php` | Tabla `pagos` |
| `database/migrations/2026_07_20_180000_create_pago_cuotas_table.php` | Tabla `pago_cuotas` |
| `resources/js/Pages/Pagos/Index.jsx` | Lista, filtros, acciones (editar, cuotas, eliminar) |
| `resources/js/Pages/Pagos/PagoFormModal.jsx` | Modal crear/editar pago |
| `resources/js/Pages/Pagos/PagoCuotasModal.jsx` | Modal resumen + registro + lista de cuotas |
| `resources/js/Components/GrupoTypeahead.jsx` | Selector de grupo en el formulario |
| `routes/web.php` | Rutas bajo middleware `auth` + `admin` |

### Rutas

| Método | URI | Nombre |
| --- | --- | --- |
| GET | `/pagos` | `pagos.index` |
| POST | `/pagos` | `pagos.store` |
| PUT/PATCH | `/pagos/{pago}` | `pagos.update` |
| DELETE | `/pagos/{pago}` | `pagos.destroy` |
| POST | `/pagos/{pago}/cuotas` | `pagos.cuotas.store` |
| DELETE | `/pagos/{pago}/cuotas/{pagoCuota}` | `pagos.cuotas.destroy` |

---

## Tablas relacionadas

### `pagos`

| Columna | Descripción |
| --- | --- |
| `grupo_id` | Grupo de viaje asociado |
| `proveedor_id` | FK a `proveedores` (catálogo sin módulo CRUD por ahora) |
| `usuario_asignado_id` | Usuario admin responsable del seguimiento (opcional) |
| `numero_cuota` | Número de cuota del plan (entero ≥ 1) |
| `prioridad` | `alta`, `media`, `baja` (calculada) |
| `estado` | `1` = Pagado, `2` = No pagado |
| `monto` | Monto total de la obligación |
| `moneda` | Ej. PEN, USD |
| `fecha_vencimiento` | Fecha límite de pago |
| `observaciones` | Texto libre opcional |
| `nombre_banco` | Banco usado en la operación (opcional) |
| `voucher_path` | Ruta del comprobante (JPG, PNG o PDF) |
| `created_by`, `updated_by` | Auditoría de usuario |

### `proveedores`

Catálogo mínimo para el select del formulario (sin pantallas de administración aún).

| Columna | Descripción |
| --- | --- |
| `nombre` | Razón social o nombre comercial |
| `tipo` | `bus` o `aerolinea` |
| `activo` | Si aparece en el select del formulario |

### `pago_cuotas`

| Columna | Descripción |
| --- | --- |
| `pago_id` | FK a `pagos` (cascade on delete) |
| `fecha` | Fecha del abono |
| `monto` | Monto abonado |
| `descripcion` | Detalle opcional del abono |
| `created_by` | Usuario que registró la cuota |

### Otras tablas vinculadas

- `grupos` — cada pago pertenece a un grupo
- `proveedores` — proveedor de bus o aerolínea
- `users` — creador del pago, usuario asignado y autor de cada cuota

---

## Reglas de negocio

### Pago principal

- Todo pago debe tener grupo, proveedor (`proveedor_id`), monto, moneda, fecha de vencimiento y número de cuota del plan.
- La **prioridad** se recalcula al guardar y al listar:
  - **Alta:** vence en 2 días o menos (incluye vencido)
  - **Media:** vence en 3 o 4 días
  - **Baja:** vence en más de 4 días
- El listado permite filtrar por prioridad, estado, creador y búsqueda libre.

### Cuotas (abonos parciales)

- **Total** = `pagos.monto` (no cambia al registrar cuotas).
- **Pagado** = suma de `pago_cuotas.monto`.
- **Falta** = Total − Pagado (mínimo 0).
- No se permite registrar una cuota con monto mayor al saldo pendiente.
- Cuando Pagado ≥ Total, el estado del pago pasa automáticamente a **Pagado** (`1`).
- Si se elimina una cuota y el total abonado baja del monto, el estado vuelve a **No pagado** (`2`).
- Solo se puede **eliminar** cuotas (no editar).
- Si se elimina un pago, sus cuotas se eliminan en cascada.

---

## Decisiones técnicas

**Fecha:** Julio 2026

### Subtabla `pago_cuotas` en lugar de modificar `pagos`

**Por qué:** Un pago puede cubrirse con varios abonos en fechas distintas. Guardar cada abono como fila propia permite historial, sumatoria y control de saldo sin duplicar registros de obligación.

**Alternativa descartada:** Crear un nuevo `Pago` por cada abono parcial. Eso mezclaría obligaciones con pagos reales y complicaría filtros y reportes.

### Estado automático desde cuotas

**Por qué:** Evita inconsistencias entre el monto abonado y el estado manual del pago.

**Alternativa descartada:** Solo estado manual en el formulario. Se descartó porque el usuario confirmó sincronización automática.

### Cuotas cargadas con eager loading en el index

**Por qué:** El modal de cuotas se abre desde la lista y necesita Total/Pagado/Falta sin una petición extra.

**Alternativa:** Endpoint JSON al abrir el modal. Válida si el volumen de cuotas crece mucho.

### Sin Service layer

**Por qué:** Sigue el patrón del resto del módulo (`PagoController` directo). La lógica de negocio relevante vive en el modelo (`calcularPrioridad`, `syncEstadoFromCuotas`, `totalPagado`).

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Monto de cuota supera saldo pendiente | Error de validación en backend y tope `max` en frontend |
| Registrar cuota con pago ya cubierto | Formulario deshabilitado cuando Falta = 0 |
| Eliminar cuota de otro pago (URL manipulada) | `404` si `pagoCuota.pago_id !== pago.id` |
| Usuario sin rol admin | Middleware `admin` bloquea acceso a rutas |
| Moneda inválida en Intl.NumberFormat | Fallback a formato `monto moneda` en frontend |

---

## Comportamiento del voucher

Las imágenes del voucher se optimizan en el navegador (canvas) antes del envío, igual que en equipaje, con tope de 5 MB (JPG, PNG o PDF).

---

## Futuras mejoras

- Editar cuotas ya registradas (fecha, monto, descripción).
- Columna en la lista con progreso visual (Pagado / Total).
- Reporte o exportación de pagos pendientes por grupo o proveedor.
- Notificación cuando un pago entra en prioridad alta.
- Adjuntar comprobante (PDF/imagen) por cuota.
- Pantalla CRUD de proveedores (hoy solo catálogo en BD).
