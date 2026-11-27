# Módulo de pulseras NFC

## Objetivo

Administrar el inventario de pulseras NFC (alta masiva, estados y asignación) y exponer una **ficha pública** al escanear el token: identificación del alumno (`/ficha/{token}`) o de la maleta (`/ficha/maleta/{token}`), contactos de emergencia y, según el rol de sesión, datos de salud o nutrición.

---

## Descripción general

El módulo integra inventario, asignación y grabación física; además publica fichas de consulta:

1. **Admin (`/Fichas-nfc`)** — CRUD de inventario: crear N pulseras a la vez, buscar, filtrar por destino (alumno o maleta), estado, grupo y subgrupo, editar nombre/estado/tipo y asignar a hijo o a equipaje. La tabla muestra el grupo y el subgrupo del alumno asignado.
2. **Ficha pública (`/ficha/{token}`)** — Página Inertia sin autenticación obligatoria. El token es un UUID hex de 32 caracteres (sin guiones).

Tipos de destino (`pulseras_nfc.tipo`):

| Valor | Destino | Asignación | Vista pública |
| --- | --- | --- | --- |
| `1` | Alumno | `hijo_id` vinculado o `participante_id` pendiente. **Una** por alumno. | `GET /ficha/{token}` → `FichaPublicaNfc/ShowAlumno` |
| `2` | Maleta | `hijo_id` o `participante_id` (el alumno dueño). `equipaje_id` apunta únicamente a la bodega de 23 kg cuando el padre ya registró la ficha. **Una** por alumno. | `GET /ficha/maleta/{token}` → `FichaPublicaNfc/ShowEquipaje` |

Estados:

| Valor | Etiqueta |
| --- | --- |
| `1` | Disponible |
| `2` | Asignada |
| `3` | Perdida |
| `4` | Bloqueada |
| `5` | Dañada |

La ficha solo se muestra si hay destino asignado **y** el estado es **Asignada**.

---

## Flujo del módulo

### Inventario (admin)

```
Admin
  ↓
GET /Fichas-nfc
  ↓
PulseraNfcController@index
  ↓
PulseraNfc/Index.jsx
  ↓
Crear: POST /Fichas-nfc (nombre físico + cantidad 1–500)
  ↓
N filas con token único y estado Disponible
  ↓
Editar: PUT /Fichas-nfc/{id} (tipo, hijo, preinscrito o equipaje, estado)
  ↓
Si hay destino → estado Asignada; si se desasigna → Disponible
Al vincular un preinscrito → conserva token y pasa de participante_id a hijo_id
Liberar asignadas: POST /Fichas-nfc/liberar-asignadas → quita destino y deja Disponible
Exportar: GET /Fichas-nfc/exportar → Excel (.xlsx) con las filas del filtro activo, sin paginar
```

### Grabación individual y masiva

El inventario escribe `url_publica` en chips mediante `NDEFReader`. El lote incluye fichas asignadas que cumplen los filtros, sin limitarse a la página visible; permite detener y reintentar. El avance no se guarda como historial persistente. Ver [grabador-nfc.md](grabador-nfc.md).

### Escaneo público (alumno)

```
Visitante escanea NFC
  ↓
GET /ficha/{token}
  ↓
FichaPublicaNfcController@show
  ↓
tipo = Alumno → ShowAlumno
  ↓
Anónimo: identificación, emergencias, viaje
Autenticado: + salud
Admin / rol 2 / doctor: + nutrición
  ↓
Opcional: POST /ficha/{token}/asistencia → notificación pendiente
  ↓
Si un administrador o TC abre la ficha y hay un aviso del itinerario activo en el subgrupo del alumno
  → el GET encola el mensaje del itinerario activo para ese subgrupo al padre y al primer contacto
  (una vez por evento, alumno, grupo y día). Ver [modos-nfc.md](./modos-nfc.md)
  ↓
Admin / TC / doctor: POST /ficha/{token}/whatsapp → encola plantilla (itinerario + mapa) al padre y emergencia
queue:work → WhatsApp json.pe + notificacion (enviado / fallo)
```

### Escaneo público (maleta)

```
GET /ficha/maleta/{token}
  ↓
tipo = Maleta → ShowEquipaje
  ↓
Dueño (alumno o pendiente) y datos del viaje
Si hay equipaje: fotos, color, marca
Si no: ficha pendiente (la etiqueta ya identifica al alumno).
Registrar bodega de 23 kg enlaza una etiqueta pendiente si hay una sola candidata y una sola bodega sin chip; cabina no participa.
  ↓
Opcional: GET /ficha/maleta/{token}/pdf
  ↓
Si un administrador o TC abre la ficha y hay un aviso del itinerario activo en el subgrupo del alumno
  → el mismo GET encola el mensaje del itinerario activo para ese subgrupo (el chip de maleta no usa otro modo)
  ↓
Admin / TC / doctor: mismo POST /ficha/{token}/whatsapp (itinerario + mapa) al padre y emergencia
```

`/ficha/{token}` con una pulsera de maleta redirige a `/ficha/maleta/{token}` para no romper chips ya grabados.

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Actions/AssignPulseraAlumno.php` | Asignación, desasignación y transferencia transaccional de pulseras de alumno |
| `app/Actions/AssignPulseraMaleta.php` | Asignación de etiquetas de maleta al alumno, con o sin `equipaje` |
| `app/Http/Controllers/PulseraNfcController.php` | Inventario admin |
| `app/Exports/PulseraNfcExcel.php` | Excel del inventario filtrado |
| `app/Http/Controllers/FichaPublicaNfcController.php` | Ficha pública y asistencia |
| `app/Models/PulseraNfc.php` | Modelo, constantes, accessor `url_publica` |
| `resources/js/Pages/PulseraNfc/Index.jsx` | Lista admin |
| `resources/js/Pages/PulseraNfc/PulseraFormModal.jsx` | Alta / edición |
| `resources/js/Pages/FichaPublicaNfc/ShowAlumno.jsx` | Ficha alumno |
| `resources/js/Pages/FichaPublicaNfc/ShowEquipaje.jsx` | Ficha maleta |
| `routes/web.php` | Rutas admin y públicas. El resource usa `parameters(['Fichas-nfc' => 'pulsera'])` para el route-model binding. |

### Rutas

| Método | URI | Nombre | Middleware |
| --- | --- | --- | --- |
| GET/POST/PUT/DELETE | `/Fichas-nfc`… | `Fichas-nfc.*` | `auth` + `admin` |
| POST | `/Fichas-nfc/liberar-asignadas` | `Fichas-nfc.liberar-asignadas` | `auth` + `admin`. Quita destino de todas las pulseras en estado Asignada |
| GET | `/Fichas-nfc/exportar` | `Fichas-nfc.export` | `auth` + `admin`. Excel de las fichas que cumplen el filtro (search, estado, tipo, grupo, subgrupo). Va antes del resource para que `exportar` no se interprete como id |
| GET | `/ficha/{token}` | `ficha-publica.show` | Público (`token` hex 32). Solo tipo alumno; si es maleta, redirige |
| GET | `/ficha/maleta/{token}` | `ficha-publica.maleta` | Público. Solo tipo maleta; si es alumno, redirige |
| GET | `/ficha/maleta/{token}/pdf` | `ficha-publica.maleta.pdf` | Público (solo pulseras tipo maleta) |
| GET | `/ficha/{token}/pdf` | `ficha-publica.pdf` | Público (alias de compatibilidad para maletas) |
| POST | `/ficha/{token}/asistencia` | `ficha-publica.asistencia` | Público |
| POST | `/ficha/{token}/whatsapp` | `ficha-publica.whatsapp` | Público (admin, TC o doctor autenticado). Throttle `ficha-whatsapp`: 90/min con sesión, 5/min anónimo |

> Relacionado pero distinto: `GET /tag/{dni_hijo}` consulta equipaje por DNI (no usa token de pulsera).

---

## Tablas relacionadas

### `pulseras_nfc`

| Columna | Descripción |
| --- | --- |
| `nombre` | Tipo físico al crear: Correa, Sin correa, Con hueco, Tarjeta |
| `token` | Identificador único (32 hex, mayúsculas) |
| `tipo` | `1` alumno / `2` maleta |
| `hijo_id` | FK opcional a `hijos` para un alumno vinculado |
| `participante_id` | FK opcional y única a `participantes` para preparar un alumno pendiente |
| `equipaje_id` | FK opcional a `equipajes` (solo tipo maleta) |
| `estado` | Disponible, Asignada, Perdida, Bloqueada, Dañada |

### Otras

- `hijos`, `equipajes` — destinos de asignación
- `contactos_emergencia` — teléfonos de emergencia en la ficha pública (con respaldo de `hijos.nums_emergencia`)
- `salud_fichas`, `nutricion_fichas` — datos sensibles en ficha alumno
- `notificaciones` — solicitudes NFC pendientes y registro de WhatsApp a familia. `mensaje` es `TEXT` (hasta 500 caracteres de contenido, con emojis y enlaces).
- `inscripciones` / `grupos` / `subgrupos` / `grupo_itinerarios` — contexto de viaje y mensajes del itinerario en la ficha

---

## Reglas de negocio

### Inventario

- Alta masiva: mismo `nombre` físico, tokens distintos, estado inicial Disponible.
- Grabación masiva: la cola incluye fichas asignadas de alumno y de maleta que cumplen los filtros. Cada tarjeta se acerca al lector y recibe su propia `url_publica`.
- Una pulsera no puede ser de alumno y de maleta a la vez (`tipo`).
- Una pulsera de alumno puede apuntar a un hijo o a un participante pendiente, nunca a ambos.
- Un participante o hijo solo puede tener **una** pulsera de alumno.
- Un alumno puede tener **una** etiqueta de maleta, asignada aunque aún no exista `equipaje`.
- Tipo alumno limpia `equipaje_id`. Tipo maleta se cuelga del alumno (`hijo_id` / `participante_id`); `equipaje_id` es opcional.
- Al eliminar una preinscripción pendiente, sus pulseras (alumno y maletas) vuelven a Disponible.
- Una maleta registrada no puede tener dos pulseras NFC.
- Al guardar la bodega de 23 kg, si el hijo tiene su etiqueta de maleta sin ficha, se escriben juntas. La cabina no participa en esta vinculación.
- En Asignar alumnos, el admin puede escribir `equipaje_id` al colgar la etiqueta de un alumno ya vinculado.
- Al borrar un `equipaje`, la etiqueta NFC sigue del alumno si ya estaba asignada; solo se vacía `equipaje_id`.
- Al asignar destino el estado pasa a Asignada; al quitar destino, a Disponible (si antes estaba asignada).
- **Liberar asignadas:** el admin puede, con confirmación, dejar sin destino y en Disponible **todas** las pulseras en estado Asignada (alumno, preinscrito o maleta). No modifica Perdida, Bloqueada ni Dañada.
- **Filtros de inventario:** destino (`tipo` alumno o maleta), estado, grupo y subgrupo. El grupo de un alumno vinculado sale de su inscripción; el de un pendiente, de `participantes`. Una maleta colgada solo del equipaje usa la inscripción del dueño. La columna Grupo / Subgrupo muestra ese par; si hay varios viajes, enseña el del filtro o, si no hay filtro, el más reciente.
- **Exportar Excel:** el botón junto a Asignar alumnos descarga un `.xlsx` con **todas** las filas del filtro aplicado (no solo la página de 10). Sin filtro, exporta el inventario completo. Columnas, en este orden: Nro (1, 2, 3… según el orden del archivo), Nombre (tipo físico: Correa, Sin correa, Con hueco, Tarjeta), Destinatario (alumno asignado), Documento de identidad, Grupo, Subgrupo, Estado, Token y Link de pulsera (URL pública de la ficha).

### Ficha pública

- Token inexistente → `404`.
- Sin destino o estado distinto de Asignada → pantalla “no disponible” con motivo.
- Visitante anónimo: sin salud ni nutrición.
- Para un participante pendiente se muestra únicamente identificación y viaje. No se exponen contactos, salud ni nutrición porque aún no existe vínculo familiar.
- Sesión autenticada: puede ver salud.
- Nutrición: `is_admin`, `rol = 2` o `rol = 4` (doctor).
- Asistencia: solo pulseras de alumno; crea `notificacion` pendiente (entrega posterior vía Twilio / comando de pendientes).
- WhatsApp a familia: administrador, TC o doctor autenticado, en la ficha del alumno y en la de la maleta. Elige un mensaje del itinerario del grupo (por fecha) o escribe uno (máx. 1500). `armarMensajeSeguimiento` usa la plantilla fija si no hay variables (hija, hijo o hijo(a) según `hijos.genero`; sin género, hijo(a)); con variables conserva el texto y sustituye `{hijo}`, `{padre}`, `{grupo}`, `{subgrupo}`, `{hora}` y `{mapa}`. Se exige mapa si no hay variables o aparece `{mapa}`. Ya no se elige un tipo de parte para decidir la plantilla. El POST encola con `SendTrazabilidadWhatsAppJob` (`contexto` `ficha-publica-nfc`). El token puede ser de alumno o de maleta: el aviso sale al apoderado del dueño. No espera a json.pe: el TC puede seguir con el siguiente escaneo aunque la señal del celular sea baja. En DigitalOcean, Supervisor corre `queue:work`, que envía y guarda una `notificacion` por destinatario. Requiere `QUEUE_CONNECTION=database` (o redis) y ese worker, igual que trazabilidad. El modal de envío hace scroll si el contenido no cabe en pantalla. El envío admite hasta **90 peticiones por minuto** por usuario autenticado para recorrer un bus; un visitante anónimo queda en 5/min. Si el alumno aún no está vinculado, el botón no aparece.

---

## Decisiones técnicas

**Fecha:** Julio–Agosto 2026

### Ruta `/ficha/{token}` en lugar de `/pulsera/...`

**Por qué:** La URL pública describe el recurso mostrado (ficha), no el hardware.

### Token UUID hex de 32 caracteres

**Por qué:** Único, apto para etiquetas NFC y validable con regex en la ruta.

### Dos vistas Inertia según tipo

**Por qué:** Alumno y maleta exponen campos distintos; evita un único componente con ramas confusas.

### WhatsApp de la ficha NFC con itinerario y plantilla de trazabilidad

**Fecha:** Septiembre 2026

**Por qué:** El TC ya escribe los partes en el itinerario del grupo. Reutilizarlos (y la plantilla con mapa) evita un segundo set de atajos y hace que el padre reciba el mismo formato desde trazabilidad o desde la pulsera.

**Alternativa descartada:** Dejar chips fijos en la ficha y un texto suelto. El padre no veía el mapa ni el contexto del viaje.

### WhatsApp de la ficha NFC en cola, no en el POST

**Fecha:** Septiembre 2026

**Por qué:** En campo el TC escanea alumno por alumno y la señal de internet es baja. Esperar a json.pe en el mismo request deja el botón bloqueado. El POST valida y encola por destinatario; en ficha de alumno conserva el enlace del subgrupo habilitado y en maleta utiliza `url_mapa_equipaje` del grupo. En DigitalOcean, Supervisor corre `queue:work` y ese proceso envía el aviso.

**Alternativa descartada:** Seguir llamando a json.pe dentro del POST. Con dos destinatarios y red lenta el modal se queda en "Enviando..." y el siguiente escaneo espera.

### Throttle de WhatsApp NFC por usuario autenticado

**Fecha:** Septiembre 2026

**Por qué:** El TC envía un aviso por alumno al escanear la pulsera (embarque, paradas). `throttle:5,1` cortaba el flujo al sexto envío del mismo minuto con el error en inglés *Too Many Attempts*. El limiter nombrado `ficha-whatsapp` deja 90/min al usuario con sesión (un bus completo con reintentos) y mantiene 5/min por IP anónima, porque la ruta es pública.

**Alternativa descartada:** Quitar el throttle. Dejaría el endpoint abierto a ráfagas anónimas contra json.pe.

### NFC de maleta asignada al alumno, no al formulario de equipaje

**Fecha:** Septiembre 2026

**Por qué:** Operación necesita pegar etiquetas el día del viaje sin esperar a que el padre registre fotos. El dueño de la maleta es el alumno; `equipaje` solo completa la ficha.

**Alternativa descartada:** Crear un `equipaje` vacío al asignar el NFC. El padre vería maletas fantasma sin fotos.

### Liberar todas las pulseras asignadas desde el inventario

**Fecha:** Septiembre 2026

**Por qué:** Al terminar un viaje hay que devolver el inventario a Disponible. Editar ficha por ficha no escala. Un POST masivo solo toca `estado = Asignada` y limpia `hijo_id`, `participante_id` y `equipaje_id`, para no reactivar pulseras perdidas, bloqueadas o dañadas.

**Alternativa descartada:** Liberar también las perdidas/bloqueadas. El hardware no está operativo; el estado debe conservarse.

### Filtro por grupo y subgrupo en el inventario NFC

**Fecha:** Octubre 2026

**Por qué:** El día del viaje el inventario se reparte por bus. Buscar por nombre no alcanza cuando hay que ver solo las fichas de un grupo o de un subgrupo, y distinguir pulseras de alumno de etiquetas de maleta.

**Alternativa descartada:** Guardar `grupo_id` en `pulseras_nfc`. El grupo ya está en la inscripción o en el padrón; copiarlo se desactualiza cuando el alumno cambia de subgrupo.

### Excel del inventario filtrado

**Fecha:** Octubre 2026

**Por qué:** En el bus hace falta la lista completa del grupo o del subgrupo, con el alumno, su documento y el enlace para abrir la ficha. La tabla pagina de 10 en 10 y no trae esa lista. El Excel usa los mismos filtros, sin cortar por página. El Nro es el orden del archivo, no el id de la base.

**Alternativa descartada:** Copiar todas las columnas de la tabla admin (id, detalle del apoderado, fecha). En campo se usa el destinatario, el documento y el link, no el id interno.

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| Token inválido o inexistente | `404` |
| Pulsera disponible / perdida / bloqueada / dañada | Ficha no disponible con mensaje |
| Maleta ya con otra pulsera | Error de validación al asignar |
| Asistencia en pulsera de maleta | `422` |
| WhatsApp sin ser admin, TC o doctor | `403` |
| Demasiados envíos WhatsApp seguidos | `429` con espera en segundos; 90/min con sesión, 5/min anónimo |
| Mensaje WhatsApp vacío o mayor a 1500 caracteres | `422` |
| Enlace del mapa vacío cuando el aviso lo usa | `422` |
| Liberar asignadas sin pulseras en ese estado | Mensaje de éxito indicando que no había nada que liberar |

---

## Relación con otros módulos

- **Equipaje:** ficha opcional de pulseras tipo maleta; el NFC se asigna primero al alumno. También existe consulta pública por DNI (`/tag/{dni_hijo}`).
- **Modos NFC:** con un aviso del itinerario activo en el subgrupo, el administrador o TC no pulsa el botón. Abrir la ficha del alumno o la de la maleta encola el mensaje del itinerario de ese subgrupo, una vez por evento, alumno, grupo y día, y muestra el resultado en ambas fichas. El botón manual sigue para el doctor y para enviar un texto distinto. Ver [modos-nfc.md](./modos-nfc.md).
- **Trazabilidad:** independiente del escaneo; comparte itinerario del grupo, enlace de mapa y plantilla de WhatsApp con el envío desde la ficha NFC ([trazabilidad.md](./trazabilidad.md)).
- **Notificaciones:** acumulan solicitudes NFC en estado pendiente.
- **Perfil hijo:** origen de fichas de salud y nutrición mostradas en la ficha alumno.
- **Asignar alumnos:** asigna subgrupo, una pulsera de alumno y una etiqueta para la bodega de 23 kg, con select buscador por nombre o token. La pulsera de alumno se puede reemplazar.

---

## Futuras mejoras

- CRUD de tipos físicos de pulsera (hoy hardcodeados: Correa / Sin correa / Con hueco / Tarjeta).
- Historial de reasignaciones de token.
- Entrega automática de la notificación de asistencia (hoy solo persiste en BD).
