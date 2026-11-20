# Flujo del encargado

Documento de operación del rol Encargado (`users.rol = 5`). Describe qué puede hacer, qué guarda el sistema y qué queda fuera de su alcance.

La guía para entregarle a la persona (un padre que apoya, sin lenguaje técnico) está en [tutorial-encargado.md](tutorial-encargado.md). El recorrido general del sistema está en [flujo-sistema.md](flujo-sistema.md).

## En una frase

El encargado entra a su panel, ve solo sus subgrupos y, por cada alumno, marca si vino hoy, anota la habitación, confirma si trae la pulsera puesta y registra si asistió a cada actividad del itinerario.

## Quién es

| Dato | Valor |
| --- | --- |
| Rol | `users.rol = 5` (`User::ROL_ENCARGADO`, `User::isEncargado()`) |
| Cuenta | La crea la agencia. No es la cuenta de padre (`rol = 1`). |
| Asignación | `subgrupos.encargado_id` apunta a ese usuario. Al guardar el subgrupo, el sistema copia nombre, teléfono y correo del usuario a los campos de encargado principal. |
| Alcance | Solo subgrupos propios. Si el subgrupo no está `activo`, las escrituras responden 403. |
| Cuenta inactiva | `users.estado = false` no pasa `authorizeUser` (403). |

El nombre y el teléfono del encargado que se muestran en la ficha pública NFC salen de `nombre_encargado_principal` y `celular_encargado_principal`. Esos campos se rellenan al asignar la cuenta; el encargado no los edita desde su panel.

## Pantalla en uso

`GET /dashboard-encargado` renderiza `EncargadoDashboard/Index`. Ese archivo monta **`EncargadoLogisticsV3`**.

En el repositorio quedan pantallas anteriores que **no** se sirven:

| Archivo | Estado |
| --- | --- |
| `EncargadoLogisticsV3.jsx` | Pantalla activa. |
| `EncargadoLogisticsV2.jsx` | Versión previa, con el mismo alcance y un dashboard en gráfico circular. No está montada. |
| `EncargadoLogistics.jsx` | Primera versión. La asistencia vive dentro de la ficha y no marca “pulsera puesta”. No está montada. |
| `LegacyIndex` dentro de `Index.jsx` | Flujo de borrador y confirmación en lote (pestañas Viaje / Actividades). No se exporta. |

Al describir el módulo, contrastar la vista que realmente monta `Index.jsx`.

## Entrada

1. El encargado inicia sesión en `/login` (correo y contraseña, o código de 6 dígitos).
2. `PostLoginRedirector` y la ruta `/` envían `rol = 5` a `dashboard-encargado`.
3. El controlador exige `isEncargado()` y `estado = true`. Cualquier otro rol recibe 403.
4. La página se refresca sola cada 10 segundos (`usePoll`, solo `subgrupos`). Si el navegador está sin red, la pantalla muestra “Sin conexión” y no guarda.

## Qué carga el panel

`EncargadoDashboardController@index` lista los subgrupos con `encargado_id` del usuario, ordenados por nombre. Por cada uno arma:

| Dato | Origen |
| --- | --- |
| Grupo y TC | `grupo.nombre`, `tc.name` y `tc.phone` |
| Alumnos vinculados | Inscripciones del subgrupo. `vinculado = true`. El nombre sale de `hijos.nombres`. |
| Plazas pendientes | Participantes del padrón aún no vinculados. `vinculado = false`. |
| Pulsera asignada | La pulsera del hijo o del participante existe y `estado = 2` (asignada). El encargado ve el nombre físico, no el token. |
| Pulsera puesta | `pulsera_puesta` en la inscripción o en el participante. |
| Habitación | `habitacion` en la inscripción o en el participante (máximo 40 caracteres). |
| Vino hoy | Fila de `presencias_viaje` del subgrupo con `fecha` de hoy. `asistio` se muestra como `viajo`; `no_asistio` como `no_viajo`. Sin fila, queda pendiente. |
| Actividades | Itinerarios del grupo (`grupo_itinerarios`), ordenados por fecha y hora, en el formato de `toListado()`. |
| Asistencia a actividad | Filas de `encargado_registros` con estado `asistio` o `no_asistio`. Si hay varias de la misma actividad, el panel usa la más reciente (`historial` ordenado por `id` descendente y `unique` por `actividad_id`). El index devuelve como máximo 100 registros de historial. |

El encargado no distingue en la interfaz si el alumno es inscripción o plaza pendiente, salvo la etiqueta **Vinculado** / **Por vincular**.

## Recorrido en la pantalla activa

```mermaid
flowchart TD
    Login[Login rol 5] --> Panel[Logística de mi subgrupo]
    Panel --> Resumen[Resumen]
    Panel --> Dashboard[Dashboard]
    Panel --> Lista[Alumnos]
    Lista --> Asistio["Asistió: presencia de hoy"]
    Lista --> NoAsistio["No asistió: bloquea la ficha"]
    Asistio --> Ficha[Ficha operativa]
    Ficha --> Habitacion[Habitación]
    Ficha --> Pulsera[Pulsera puesta o no puesta]
    Ficha --> Actividad[Asistió o no asistió a la actividad]
```

Tres pestañas:

1. **Resumen.** Conteos de alumnos, vinculados, pendientes de vinculación, con pulsera, sin pulsera y cantidad de habitaciones distintas. Cada tarjeta abre la lista ya filtrada. Abajo avisa cuántos alumnos siguen sin habitación.
2. **Dashboard.** Barras de vinculados y pendientes, de asistencia del día (asistieron, no asistieron, sin registrar) y del checklist de salida: pulsera asignada, pulsera puesta y habitación asignada.
3. **Alumnos.** Búsqueda por nombre y filtros (todos, vinculados, pendientes, con o sin pulsera, con o sin habitación). Quien no asistió queda al final de la lista.

Si el encargado tiene más de un subgrupo, un selector cambia de bus. Con uno solo, se muestra el nombre del grupo, el subgrupo y el TC.

## Acciones que guarda

Todas exigen que el subgrupo sea del usuario y esté activo. El alumno tiene que pertenecer a ese subgrupo (`inscripciones` o participantes pendientes, según `tipo`).

### Asistencia del día

Botones de la tarjeta: **Asistió** y **No asistió**.

`POST /dashboard-encargado/subgrupos/{subgrupo}/registros` (`encargado.registros.store`) con `estado` `viajo` o `no_viajo`.

| Botón en pantalla | Valor enviado | Qué se guarda |
| --- | --- | --- |
| Asistió | `viajo` | `PresenciaViaje::registrar` con estado `asistio` para la fecha de hoy. Una fila por alumno, subgrupo y día (`updateOrCreate`): volver a marcar reemplaza el estado. |
| No asistió | `no_viajo` | La misma fila, con estado `no_asistio`. Además borra la habitación y deja `pulsera_puesta` en falso. |

La ficha de quien no asistió queda bloqueada en la interfaz (candado). El servidor rechaza habitación y asistencia a actividad si la presencia de hoy es `no_asistio`.

Marcar de nuevo **Asistió** el mismo día vuelve a abrir la ficha. La habitación y la pulsera puesta no se restauran solas: hay que anotarlas otra vez.

### Habitación

`PUT /dashboard-encargado/subgrupos/{subgrupo}/habitacion` (`encargado.alumnos.room`).

Texto libre de hasta 40 caracteres. Vacío guarda `null`. Si el alumno no asistió hoy, responde error de validación: no se puede asignar habitación.

### Pulsera puesta

`PUT /dashboard-encargado/subgrupos/{subgrupo}/pulsera-puesta` (`encargado.alumnos.pulsera-puesta`).

Booleano `pulsera_puesta`. Si queda en verdadero, guarda `pulsera_puesta_at` con la hora actual; si queda en falso, esa hora vuelve a `null`.

Esto **no** asigna ni desasigna la pulsera del inventario. Solo registra si el alumno la trae puesta. Si no hay pulsera con `estado = 2`, la ficha dice que no tiene pulsera y no ofrece el interruptor. La asignación la hace la agencia (ver [modulos/asignar-alumnos.md](modulos/asignar-alumnos.md) y [modulos/pulseraNFC.md](modulos/pulseraNFC.md)).

Al vincular una preinscripción, la habitación y el estado de pulsera puesta pasan del participante a la inscripción.

### Asistencia a una actividad

Dentro de la ficha, el encargado elige una actividad del itinerario del grupo y marca **Asistió** o **No asistió**.

El mismo `POST` de registros, con `estado` `asistio` o `no_asistio` y `actividad_id` obligatorio. La actividad tiene que existir en `grupo_itinerarios` de ese `grupo_id`.

Cada envío **inserta** una fila en `encargado_registros`. No reemplaza la anterior. La pantalla muestra la más reciente de esa actividad. Si la presencia de hoy es “no asistió”, el servidor rechaza el registro.

La observación que envía la pantalla activa va vacía. El controlador la acepta hasta 2000 caracteres, pero esta interfaz no pide texto.

## Lo que el servidor aún acepta y la pantalla no muestra

`store` también valida `retirado` y `observacion`.

- `retirado` inserta el registro y quita al alumno del subgrupo (`AssignSubgrupo` con subgrupo `null`).
- `observacion` solo inserta el registro.

`EncargadoLogisticsV3` no envía esos estados. Si otra petición los manda, el servidor sí los ejecuta. No forman parte del flujo que usa el encargado.

## Qué no hace este rol

- No configura GPS ni visores. La ubicación del alumno la consultan la familia y la operación. Ver [GPS_NFC_CONFIGURACION.md](GPS_NFC_CONFIGURACION.md).
- No graba chips ni abre la ficha pública NFC para disparar avisos. Escanear la pulsera y el modo automático siguen siendo de administrador o TC. Ver [modulos/modos-nfc.md](modulos/modos-nfc.md).
- No envía WhatsApp ni correo.
- No ve fichas de salud ni de nutrición (eso es del doctor y del administrador).
- No vincula al hijo con el padre. “Por vincular” solo informa que la plaza sigue en el padrón.
- No crea alumnos, no cambia de subgrupo y no edita el itinerario. Si no hay actividades, la ficha lo dice y no hay nada que marcar.

## Tablas que toca

| Tabla | Uso |
| --- | --- |
| `subgrupos` | Filtro por `encargado_id` y `activo`. |
| `inscripciones`, participantes | Lista, `habitacion`, `pulsera_puesta`, `pulsera_puesta_at`. |
| `presencias_viaje` | Presencia de hoy. Una fila por alumno y día en ese subgrupo. |
| `encargado_registros` | Historial de actividades (y, si se enviaran, de retiro u observación). |
| `grupo_itinerarios` | Catálogo de actividades del grupo. |
| `pulseras_nfc` | Solo lectura: si está asignada (`estado = 2`) y su nombre. |

`presencias_viaje` y `encargado_registros` son registros distintos. La primera responde “¿vino hoy al viaje?”. La segunda responde “¿estuvo en esta actividad?”.

## Rutas

| Método | Ruta | Nombre | Acción |
| --- | --- | --- | --- |
| GET | `/dashboard-encargado` | `dashboard-encargado` | Panel |
| POST | `/dashboard-encargado/subgrupos/{subgrupo}/registros` | `encargado.registros.store` | Presencia del día o asistencia a actividad |
| PUT | `/dashboard-encargado/subgrupos/{subgrupo}/habitacion` | `encargado.alumnos.room` | Habitación |
| PUT | `/dashboard-encargado/subgrupos/{subgrupo}/pulsera-puesta` | `encargado.alumnos.pulsera-puesta` | Pulsera puesta |

Las cuatro exigen sesión `auth`. El controlador vuelve a comprobar rol, estado de la cuenta, dueño del subgrupo y que el subgrupo esté activo. La presencia del día se guarda dentro de una transacción con bloqueo del subgrupo y del alumno.

## Mensajes que ve el encargado

| Situación | Texto |
| --- | --- |
| Marcó que vino | Asistencia registrada. |
| Marcó que no vino | Alumno marcado como no asistió y movido al final. |
| Habitación guardada | Habitación actualizada. |
| Pulsera | Pulsera marcada como puesta. / Pulsera marcada como no puesta. |
| Actividad guardada | Asistencia de actividad actualizada. |
| Falló el guardado | No se pudo guardar la asistencia. / No se pudo actualizar la habitación. / No se pudo actualizar la pulsera. / No se pudo guardar la actividad. |
| Sin internet | Sin conexión. Los cambios no se pueden guardar. |
| Sin subgrupo | No tienes un subgrupo asignado. |
| Sin pulsera en inventario | Este alumno no tiene una pulsera asignada. |
| Sin actividades | Aún no hay actividades configuradas. |
| No asistió y se intenta habitación o actividad | No se puede asignar habitación… / No se puede registrar una actividad… |

El flash `Registro guardado.` del controlador no se pinta en V3. La confirmación que ve la persona es el aviso local de la pantalla, tras la respuesta correcta del servidor.
