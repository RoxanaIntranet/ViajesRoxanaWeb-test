# Modos NFC

## Objetivo

Preparar un aviso de WhatsApp y enviarlo solo al escanear. Con un modo activo, abrir la ficha pública del alumno o la de la maleta encola ese mensaje al padre, sin pulsar **Enviar WhatsApp a Apoderado**.

El botón manual sigue existiendo. Sirve cuando no hay modo activo, o cuando un TC o un doctor quieren elegir otro texto del itinerario.

---

## Descripción general

Hay dos formas de avisar a la familia desde la pulsera. No se mezclan.

| | Modo automático | Botón de la ficha |
| --- | --- | --- |
| Quién lo dispara | Un administrador o TC con sesión, al abrir la ficha | Administrador, TC o doctor, pulsando el botón |
| Dónde | `GET /ficha/{token}` y `GET /ficha/maleta/{token}` | `POST /ficha/{token}/whatsapp` |
| Texto | El mensaje guardado en el modo activo | Un parte del itinerario, o uno escrito en el modal |
| Cuántas veces | Una por estudiante, por modo y por día | Cada envío que confirme el operador |

La pantalla de configuración es **Modos NFC** (`/nfc-modes`), solo para administradores. Ahí se crean grupos de eventos (un día o una actividad), se redacta cada modo y se activa uno. Activar uno apaga el que estaba en vivo: en el viaje solo hay un modo activo a la vez.

El modo se guarda apagado. Mientras no haya ninguno activo, el escaneo solo abre la ficha y deja el botón manual.

---

## Flujo del módulo

### Preparar el modo

```
Administrador
  ↓
GET /nfc-modes
  ↓
NfcModeController@index → NfcModes/GestionModos.jsx
  ↓
Crea un grupo de eventos (Día 1, salida, hotel…)
  ↓
Crea el modo: nombre, tipo (llegada, salida o personalizado), color, visibilidad y mensaje
  ↓
El modo queda apagado
  ↓
PATCH /nfc-modes/{id}/activate
  ↓
Los demás modos pasan a is_active = false
```

El mensaje admite hasta 1500 caracteres y los mismos huecos de Mensajería: `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` y `{mapa}`. Hay plantillas de Entrada y Salida para no empezar en blanco.

La visibilidad no elige qué pulsera se escanea. Elige dónde verá el padre el punto del recorrido:

| Valor | En la pantalla de modos | Qué ve el padre |
| --- | --- | --- |
| `child` | Recorrido del hijo | Lista **Recorrido** del mapa del hijo |
| `luggage` | Seguimiento de maleta | **Recorrido de mi maleta** |
| `internal` | Solo interno | No aparece en esas dos listas |

Un modo con visibilidad de hijo o de maleta se muestra como pendiente aunque todavía no esté activo. Activarlo solo habilita el envío al escanear. El escaneo confirma ese punto con fecha y con el nombre de quien escaneó, y no duplica el pendiente.

### Escanear y enviar solo

```
Administrador, con sesión en el celular
  ↓
Acerca el celular a la pulsera del alumno o a la etiqueta de la maleta
  ↓
GET /ficha/{token}          ficha del alumno
GET /ficha/maleta/{token}   ficha de la maleta
  ↓
FichaPublicaNfcController
  ↓
Si la ficha se puede mostrar:
  NfcAutomaticModeService::handle(pulsera, usuario)
  ↓
¿Es administrador o TC y hay un modo con is_active?
  No → la ficha se abre y no sale ningún WhatsApp automático
  Sí → resuelve al alumno (pulsera.hijo, o el dueño del equipaje)
  ↓
dispatchToChild
  ↓
Registra nfc_mode_scans y encola SendTrazabilidadWhatsAppJob
  contexto: ficha-publica-nfc
  ↓
queue:work envía por json.pe y guarda la notificacion
```

Las fichas del alumno y de la maleta muestran un recuadro con el resultado: mensaje en cola, escaneo ya registrado o error al programar el aviso.

El alumno sale de la pulsera. Si la etiqueta de maleta no tiene `hijo_id`, se usa el hijo del `equipaje` vinculado. Sin alumno vinculado (solo un preinscrito) no hay padre y el modo no envía.

### A quién le llega

El aviso automático va a dos números, sin repetir el mismo teléfono:

1. El celular de la cuenta del padre (`users.phone`).
2. El primer contacto de emergencia del alumno. Si no hay contactos estructurados, el primer número antiguo de `hijos.nums_emergencia`.

Los demás teléfonos de emergencia no reciben este WhatsApp. Quedan para llamar si los dos primeros no contestan.

`{padre}` se rellena con el primer nombre de quien recibe ese mensaje (el padre o el contacto). `{mapa}` sale del GPS asignado al grupo. Si no hay coordenadas, el enlace es `{GPS_BASE_URL}/ui/map/objects/list`. Si el texto no trae ningún hueco, se usa la plantilla fija de seguimiento, que siempre incluye el mapa.

El POST no espera a json.pe. Hace falta `queue:work`, igual que en trazabilidad y en el botón manual de la ficha.

### Enviar a un grupo sin escanear

Desde la tarjeta del modo, **Enviar por grupo o subgrupo** manda el mismo mensaje a los alumnos elegidos, sin acercar la pulsera. Cada alumno puede quedar en uno de tres estados:

- **Participa:** se encola el aviso.
- **No participa en esta actividad:** solo ese evento, solo ese día. Un escaneo posterior del mismo modo no le escribe.
- **No asistió al viaje:** queda bloqueado para todos los modos de ese viaje.

**Reenvío manual** permite volver a escribir a quien ya recibió ese evento hoy. Sin esa casilla, el segundo intento del mismo día no duplica el WhatsApp.

En la pantalla del grupo (`NfcModes/Show`) cada mensaje del día queda plegado: se ve la hora, el título y si está activo. Al abrirlo aparecen las funciones de ese mensaje (visibilidad, subgrupos, activar, enviar ahora, programar y envío a un alumno). El que ya está activo en algún subgrupo se abre solo.

**Enviar ahora a los marcados** elige a quién escribe, dentro de los subgrupos marcados:

- **Todos los marcados:** cada alumno vinculado de esos subgrupos.
- **Solo quienes asistieron:** solo quienes tienen `asistio` hoy en `presencias_viaje` (la lista de Monitoreo). Sin confirmar, No asistió y Faltó no entran.

Esa lista es del día y del subgrupo. En Monitoreo, **Limpiar asistencia** borra Asistió, No asistió y Faltó de hoy en ese bus para empezar la siguiente actividad. No quita la ausencia de todo el viaje.

### Alarma sin señal

En la misma tarjeta, **Programar envío** deja ese mensaje del itinerario para una hora de Perú. No enciende ni apaga el aviso vivo del escaneo: se pueden armar varias filas, y el escaneo sigue usando el aviso que esté activo en el bus.

A esa hora el servidor corre `avisos:enviar-programados` y llama a `enviarSubgrupos` con los subgrupos marcados y el alcance elegido. «Solo quienes asistieron» se mira en ese momento, no cuando se programó. El celular puede estar sin internet: quien envía es el servidor. Hace falta que el cron del servidor ejecute `php artisan schedule:run` cada minuto, y que `queue:work` siga activo. En la computadora de desarrollo, `php artisan serve` no dispara esa hora: hay que correr `php artisan schedule:work`.

La tarjeta conserva la alarma después de la hora. Pasa de **Programado** a **Enviado** (con cuántos WhatsApp entraron a la cola) o a **Con error**. **Cancelar** solo aparece mientras sigue programada. La pantalla se actualiza sola cada 15 segundos.

La alarma no vuelve a escribir a quien ya recibió ese mensaje hoy. Si más tarde hay señal y se escanea, no sale un segundo WhatsApp. Solo un administrador programa o cancela, y solo mientras la alarma sigue pendiente.

El módulo suelto de avisos programados ya no existe. El texto, la gente y el recorrido son los del modo NFC.

---

## Qué ocurre en cada escaneo

`NfcAutomaticModeService` aplica estas reglas, en este orden:

1. Si quien abre la ficha no es administrador ni TC, o no hay modo activo, no hace nada.
2. Una llave de 45 segundos por pulsera y modo ignora el doble toque o la recarga del navegador.
3. Si el alumno está marcado como ausente de todo el viaje, no envía.
4. Si hoy ya quedó como “no participa” en ese modo, no envía.
5. Si hoy ya hubo un envío o un registro de ese modo para ese alumno y ese grupo, no vuelve a enviar. El reenvío manual es la excepción.
6. Crea la fila del escaneo aunque no haya teléfonos. Sin destinatarios el estado queda `skipped` y el punto igual puede verse en el recorrido.
7. Encola un job por teléfono. Si todos entran a la cola, el estado es `queued`. Si alguno falla al encolar, `failed`.

El detalle guardado distingue el origen: “Escaneo registrado” cuando hubo pulsera, y “Envío grupal registrado” cuando salió desde el grupo.

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/NfcModeController.php` | Lista, alta, edición, activar, desactivar, orden y envío por grupo |
| `app/Http/Controllers/NfcEventGroupController.php` | Grupos de eventos: crear, renombrar, ordenar, duplicar y borrar |
| `app/Services/NfcAutomaticModeService.php` | Decide si el escaneo encola el WhatsApp |
| `app/Http/Controllers/FichaPublicaNfcController.php` | Llama al servicio al abrir la ficha del alumno y la de la maleta |
| `app/Services/TripTrackingService.php` | Arma el recorrido del padre según la visibilidad del modo |
| `app/Models/NfcMode.php` | Modo: mensaje, tipo, color, visibilidad y si está activo |
| `app/Models/NfcModeScan.php` | Cada escaneo o envío grupal |
| `resources/js/Pages/NfcModes/GestionModos.jsx` | Pantalla de modos |
| `resources/js/Pages/FichaPublicaNfc/ShowAlumno.jsx` | Ficha del alumno y recuadro del resultado automático |
| `resources/js/Pages/FichaPublicaNfc/ShowEquipaje.jsx` | Ficha de la maleta y recuadro del resultado automático |
| `resources/js/Pages/FichaPublicaNfc/AutomaticModeResult.jsx` | Confirmación compartida de mensaje en cola, duplicado o error |
| `resources/js/Pages/FichaPublicaNfc/WhatsAppPadreModal.jsx` | Envío manual, distinto del modo |
| `resources/js/Components/LocationModal.jsx` | Recorrido del hijo |
| `resources/js/Components/EquipajeStatusModal.jsx` | Recorrido de la maleta |

### Rutas

| Método | URI | Nombre | Quién |
| --- | --- | --- | --- |
| GET | `/nfc-modes` | `nfc-modes.index` | Admin |
| POST | `/nfc-modes` | `nfc-modes.store` | Admin |
| PUT | `/nfc-modes/{nfcMode}` | `nfc-modes.update` | Admin |
| PATCH | `/nfc-modes/{nfcMode}/activate` | `nfc-modes.activate` | Admin |
| PATCH | `/nfc-modes/{nfcMode}/deactivate` | `nfc-modes.deactivate` | Admin |
| DELETE | `/nfc-modes/{nfcMode}` | `nfc-modes.destroy` | Admin. Hay que desactivarlo antes |
| PATCH | `/nfc-modes/reorder` | `nfc-modes.reorder` | Admin |
| POST | `/nfc-modes/{nfcMode}/send-group` | `nfc-modes.send-group` | Admin |
| POST/PUT/PATCH/DELETE | `/nfc-event-groups…` | `nfc-event-groups.*` | Admin |

Las rutas viven bajo `auth` + `admin`.

---

## Tablas relacionadas

### `nfc_modes`

| Columna | Descripción |
| --- | --- |
| `event_group_id` | Grupo de eventos (día o actividad) |
| `name` | Nombre que ve el operador y el padre en el recorrido |
| `type` | `arrival`, `departure` o `custom` |
| `message` | Texto de WhatsApp, con o sin huecos |
| `color` | `red`, `green` u `orange`. Solo identifica la tarjeta |
| `visibility` | `child`, `luggage` o `internal` |
| `sort_order` | Orden dentro del grupo de eventos |
| `is_active` | Solo uno puede estar en verdadero |
| `activated_at` | Cuándo se encendió |
| `created_by` | Administrador que lo creó |

### `nfc_mode_scans`

| Columna | Descripción |
| --- | --- |
| `nfc_mode_id` | Modo usado en ese momento |
| `pulsera_nfc_id` | Pulsera escaneada. Vacío en el envío por grupo |
| `hijo_id` | Alumno |
| `grupo_id` | Grupo del viaje |
| `visibility` | Copia de la visibilidad del modo. No cambia si después se edita el modo |
| `checkpoint_name` | Nombre del evento, copiado al escanear |
| `scanned_by` | Quién abrió la ficha o lanzó el envío grupal |
| `status` | `queued`, `recorded`, `failed`, `skipped`, `skipped_activity` o `absent_trip` |
| `recipients` | Cuántos avisos entraron a la cola |
| `detail` | Texto corto: en cola, sin teléfonos, ausencia, reenvío |

### Otras

- `nfc_event_groups` — días o actividades que agrupan los modos.
- `pulseras_nfc` — la pulsera que se escanea. El tipo (alumno o maleta) no elige el modo: lo elige el modo activo.
- `hijos`, `users`, `contactos_emergencia` — padre y primer contacto.
- `inscripciones` — grupo, subgrupo y ausencia de todo el viaje (`trip_attendance_status`).
- `notificaciones` — una fila por destinatario cuando el worker envía o falla.

---

## Reglas de negocio

- Solo un administrador o TC dispara el envío al abrir la ficha. Un doctor, el padre o un visitante no encolan el modo.
- El mismo modo activo sirve para la pulsera del alumno y para la etiqueta de la maleta. No hace falta un modo distinto por tipo de chip.
- Un alumno recibe ese evento una sola vez por día. Escanear la pulsera y, después, la maleta no manda un segundo WhatsApp.
- Sin teléfono del padre ni contacto de emergencia, el punto del recorrido igual se guarda.
- La ausencia de todo el viaje bloquea los modos siguientes. “No participa” solo afecta a ese evento de hoy.
- No se puede borrar un modo que sigue activo.
- El orden de los grupos y de los eventos es el orden del recorrido que ve el padre.
- El botón **Enviar WhatsApp a Apoderado** no lee el modo activo. Sigue enviando el texto que elija el operador en el modal. Ver [pulseraNFC.md](./pulseraNFC.md).

---

## Decisiones técnicas

**Fecha:** Octubre 2026

### El aviso sale al abrir la ficha, no con un segundo botón

**Por qué:** En el bus el administrador o TC escanea alumno por alumno. El mensaje ya está escrito en el modo. Pedir otra pulsación y elegir el itinerario otra vez retrasa la fila.

**Alternativa descartada:** Dejar solo el modal de la ficha. El operador repetía el mismo parte en cada pulsera.

### Un solo modo activo para las dos fichas

**Por qué:** El evento del momento es uno (llegada, salida, maleta en bodega). La pulsera del alumno y la etiqueta de la maleta identifican al mismo estudiante. El servicio resuelve al hijo en los dos casos y usa el modo que está en vivo.

**Alternativa descartada:** Un modo activo por tipo de pulsera. Había que acordarse de cambiar el modo según el chip que se acercara.

### La visibilidad no decide qué chip dispara el envío

**Por qué:** Operación a veces confirma al hijo escaneando la maleta, o al revés. El modo dice si ese punto se publica en el recorrido del hijo, en el de la maleta, o solo por dentro. El chip solo identifica al alumno.

### Padre y primer contacto, no toda la lista de emergencia

**Por qué:** El escaneo es un aviso corto y repetido durante el día. Escribir a todos los familiares en cada punto llena el chat. El resto de números sigue en la ficha para llamar.

**Alternativa descartada:** Reutilizar la lista completa con opt-in de trazabilidad. Ese parte es menos frecuente y va al subgrupo entero.

### Una vez por estudiante y por día

**Por qué:** El mismo alumno se escanea al subir al bus y otra vez si se revisa la maleta. La familia no debe recibir el mismo “ya salimos” dos veces. El reenvío queda explícito en el envío por grupo.

### Encolar, no esperar a json.pe

**Por qué:** La señal en campo es baja. El escaneo tiene que abrir la ficha y seguir con el siguiente alumno. Es el mismo criterio que el botón manual de la ficha y que trazabilidad.

---

## Posibles errores

| Situación | Comportamiento |
| --- | --- |
| No hay modo activo | La ficha abre normal. No sale WhatsApp automático |
| Escanea un doctor, padre o visitante | No se encola el modo. El doctor puede usar el botón manual |
| Alumno aún no vinculado | No hay padre. El modo no envía |
| Pulsera no asignada, perdida, bloqueada o dañada | La ficha no se muestra y el modo no corre |
| Mismo alumno, mismo modo, el mismo día | “Este evento ya fue registrado para el estudiante.” |
| Doble toque en la misma pulsera | “Este escaneo ya fue procesado hace unos segundos.” |
| Ausente de todo el viaje | No envía. El mensaje lo dice en la ficha del alumno |
| No participa en esa actividad hoy | No envía |
| Sin teléfonos | El escaneo queda registrado y no hay WhatsApp |
| La cola no está corriendo | El aviso queda en `jobs`. La ficha igual dice que se encoló |
| Ficha de maleta | Muestra la misma confirmación de encolado, duplicado o error que la ficha del alumno |

---

## Relación con otros módulos

- **Pulsera NFC:** la ficha pública es la puerta del envío. El inventario y el botón manual están en [pulseraNFC.md](./pulseraNFC.md).
- **Equipaje:** escanear la etiqueta de maleta identifica al mismo alumno y puede disparar el modo activo. El aviso de “equipaje registrado” es otro mensaje y sale al guardar la maleta, no al escanear. Ver [equipaje.md](./equipaje.md).
- **Trazabilidad:** otro canal. El parte del subgrupo lo elige el coordinador. El modo usa el texto guardado en `/nfc-modes`. Los dos encolan `SendTrazabilidadWhatsAppJob`.
- **GPS:** `{mapa}` usa el dispositivo del grupo. La configuración está en [GPS_NFC_CONFIGURACION.md](../GPS_NFC_CONFIGURACION.md).
- **Recorrido del padre:** los puntos confirmados y los pendientes salen de estos modos. Visibilidad `child` en el mapa del hijo; `luggage` en el recorrido de la maleta.

---

## Futuras mejoras

- Consultar mediante actualización en segundo plano si json.pe terminó en estado enviado o fallo; la respuesta inmediata hoy confirma que el mensaje entró a la cola.
