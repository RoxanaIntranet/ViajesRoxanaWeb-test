# Módulo de pulseras NFC

## Resumen

Administrar el inventario de pulseras NFC (alta masiva, estados y asignación) y exponer una **ficha pública** al escanear el token: identificación del alumno (`/ficha/{token}`) o de la maleta (`/ficha/maleta/{token}`), contactos de emergencia y, según el rol de sesión, datos de salud o nutrición.

---

## Acceso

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

## Flujo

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
Admin / TC / doctor: POST /ficha/{token}/whatsapp → encola aviso al titular y al contacto principal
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
Admin / TC / doctor: mismo POST /ficha/{token}/whatsapp al titular y al contacto principal
```

Las vistas redirigen al URL correspondiente al tipo real en ambos sentidos, para no romper chips ya grabados.

---

## Referencias y pruebas

| Archivo | Rol |
| --- | --- |
| [AssignPulseraAlumno](../../app/Actions/AssignPulseraAlumno.php) y [AssignPulseraMaleta](../../app/Actions/AssignPulseraMaleta.php) | Asignación de pulseras y etiquetas |
| [Controlador de inventario](../../app/Http/Controllers/PulseraNfcController.php) y [exportador](../../app/Exports/PulseraNfcExcel.php) | Inventario y Excel filtrado |
| [Controlador público](../../app/Http/Controllers/FichaPublicaNfcController.php) y [modelo](../../app/Models/PulseraNfc.php) | Fichas, asistencia, WhatsApp y `url_publica` |
| [Inventario](../../resources/js/Pages/PulseraNfc/Index.jsx) y [formulario](../../resources/js/Pages/PulseraNfc/PulseraFormModal.jsx) | Lista y alta/edición |
| [Ficha alumno](../../resources/js/Pages/FichaPublicaNfc/ShowAlumno.jsx) y [ficha maleta](../../resources/js/Pages/FichaPublicaNfc/ShowEquipaje.jsx) | Vistas públicas |
| [Rutas](../../routes/web.php) | El resource usa `parameters(['Fichas-nfc' => 'pulsera'])` para resolver el modelo de edición y baja |

[FichaPublicaTest](../../tests/Feature/FichaPublicaTest.php) y [FichaPublicaEquipajeNfcTest](../../tests/Feature/FichaPublicaEquipajeNfcTest.php) cubren vistas, disponibilidad, roles, maleta, PDF y asignación. [ParticipanteAutoAsignacionPulserasTest](../../tests/Feature/ParticipanteAutoAsignacionPulserasTest.php) cubre el reparto operativo, y [PulseraNfcIndexFilterTest](../../tests/Feature/PulseraNfcIndexFilterTest.php), filtros y Excel.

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
| POST | `/ficha/{token}/whatsapp` | `ficha-publica.whatsapp` | Ruta fuera del grupo `auth`, pero el controlador exige sesión admin, TC o doctor. Throttle `ficha-whatsapp`: 90/min por usuario con sesión, 5/min por IP anónima |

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
| `participante_id` | FK opcional a `participantes` para preparar un alumno pendiente. [Una migración posterior](../../database/migrations/2026_09_19_130000_drop_unique_participante_id_from_pulseras_nfc_table.php) elimina la unicidad para admitir alumno y maleta del mismo pendiente. |
| `equipaje_id` | FK opcional a `equipajes` (solo tipo maleta) |
| `estado` | Disponible, Asignada, Perdida, Bloqueada, Dañada |

### Otras

- `hijos`, `equipajes` — destinos de asignación
- `contactos_emergencia` — teléfonos de emergencia en la ficha pública (con respaldo de `hijos.nums_emergencia`)
- `salud_fichas`, `nutricion_fichas` — datos sensibles en ficha alumno
- `notificaciones` — solicitudes NFC pendientes (descripción opcional de hasta 500 caracteres) y avisos WhatsApp a familia (texto de entrada de hasta 1500). `mensaje` es `TEXT`.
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
- Cualquier sesión autenticada con el enlace puede recibir la ficha de salud; no se comprueba titularidad ni asignación al grupo en este controlador.
- Nutrición: `is_admin`, `rol = 2` o `rol = 4` (doctor).
- Asistencia: solo alumno vinculado con pulsera disponible para consulta. Registra una notificación `pendiente`; el [comando Twilio](../../app/Console/Commands/SendWhatsappNotifications.php) es un flujo separado, no se dispara por ese POST ni está agendado en [routes/console.php](../../routes/console.php). No marca asistencia en el bus.
- WhatsApp a familia: administrador, TC o doctor autenticado en ambas fichas si el alumno está vinculado. Seleccionar mensaje del itinerario por fecha o escribir uno (máx. 1500); el mismo formato de [Trazabilidad](trazabilidad.md) permite usar o no plantilla y sustituir variables. El backend exige enlace cuando se usa el formato fijo o `{mapa}`. Para alumno toma el enlace del subgrupo habilitado; para maleta, el guardado en `grupos.url_mapa_equipaje` (no reemplaza ese campo con el enlace del formulario). Encola `SendTrazabilidadWhatsAppJob` con contexto `ficha-publica-nfc`, no espera a json.pe con cola asíncrona. Ver [configuración](../operacion.md#gps-y-nfc).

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

**Por qué:** En campo el TC escanea alumno por alumno y la señal de internet es baja. Esperar a json.pe en el mismo request deja el botón bloqueado. El POST valida y encola por destinatario; el worker obtiene el resultado del proveedor y actualiza la notificación.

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

## Límites

- Token no equivale a sesión ni a permiso por alumno. La ficha anónima puede incluir datos personales y de viaje y, en el caso del alumno vinculado, contactos de emergencia; el PDF público de maleta también se obtiene por token. Compartir estos enlaces y el Excel únicamente con quienes los necesiten. Liberar no rota el token: una reasignación hace que el chip y la URL de antes abran el nuevo destino.
- El [controlador público](../../app/Http/Controllers/FichaPublicaNfcController.php) comprueba sesión para salud y rol para nutrición y WhatsApp manual; no aplica el alcance por grupo/alumno de [Monitoreo](monitoreo.md). El [servicio automático](../../app/Services/NfcAutomaticModeService.php) tampoco compara la asignación del TC con el subgrupo. Revisar la política de acceso a datos de menores y probar el aislamiento entre cuentas.
- Asistencia es pública por token y no tiene un limitador específico de ruta como `ficha-whatsapp`. Revisar protección contra repetición si se va a operar el canal Twilio.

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
- Procesamiento automático de solicitudes de asistencia si se decide operar el comando Twilio.
