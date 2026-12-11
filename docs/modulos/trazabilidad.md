# Módulo de Trazabilidad

## Resumen

Notificar por WhatsApp a los padres de participantes inscritos en el grupo y asignados a un **subgrupo** sobre la ubicación y el estado de sus hijos durante un viaje activo.

---

## Acceso

Las rutas web tienen sesión y middleware `admin`. El rol TC por sí solo no permite operar este panel. El antiguo acceso `/nfc/{dni}` y el escáner de trazabilidad no forman parte del flujo actual.

---



## Flujo

Elegir un subgrupo, seleccionar un texto del itinerario por día o redactarlo, revisar destinatarios y obtener las coordenadas del dispositivo del operador. Añadir el enlace si el formato lo requiere. El mapa compartido y las coordenadas de la publicación son datos distintos.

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
Formulario: select del itinerario del grupo (por fecha) + texto libre + enlace del mapa + GPS + vista previa de padres
        ↓
POST /trazabilidad/mensaje/{subgrupo}
        ↓
Registra trazabilidad por hijo (MySQL)
        ↓
Encola SendTrazabilidadWhatsAppJob por destinatario
        ↓
Notificacion (encolado) → worker → WhatsApp json.pe → enviado / fallo
```

---



## Referencias y pruebas


- [Controlador web](../../app/Http/Controllers/TrazabilidadController.php), [modelo](../../app/Models/Trazabilidad.php), [job](../../app/Jobs/SendTrazabilidadWhatsAppJob.php) y [formato WhatsApp](../../app/Services/WhatsAppService.php).
- [Listado](../../resources/js/Pages/Trazabilidad/Index.jsx), [formulario](../../resources/js/Pages/Trazabilidad/Mensaje.jsx) y [rutas](../../routes/web.php).
- [TrazabilidadEnviarMensajeTest](../../tests/Feature/TrazabilidadEnviarMensajeTest.php): registro y cola, variables, comunicado sin plantilla y fallo sin token. [MensajeSeguimientoWhatsAppTest](../../tests/Unit/MensajeSeguimientoWhatsAppTest.php): formato del texto familiar.


---



## Tablas relacionadas

- `trazabilidad` — historial de eventos (mensaje + GPS por hijo)
- `grupo_itinerarios` — mensajes del viaje por grupo, fecha y hora; alimentan el select del formulario
- `contactos_emergencia` — familiares extra del hijo (opt-in de avisos)
- `subgrupos` — unidad operativa del mensaje; `url_mapa` es el enlace de seguimiento GPS de ese subgrupo
- `grupos` — fechas del viaje
- `inscripciones` — vínculo hijo ↔ grupo ↔ padre (`usuario_id`); `subgrupo_id` es la asignación operativa opcional
- `users` — padres con `rol = 1` y campo `phone`
- `notificaciones` — registro del envío WhatsApp. `mensaje` es `TEXT`; el formulario acepta hasta 1500 caracteres de texto de entrada.

---



## Reglas de negocio

1. El **listado** solo incluye subgrupos activos cuyo grupo tenga `fecha_inicio <= hoy <= fecha_fin`; el formulario y el POST no repiten ese filtro.
2. El padre de la cuenta (`rol = 1`) recibe WhatsApp si tiene `users.phone`.
3. Recibe un único contacto adicional habilitado para notificaciones, priorizando `es_principal` y luego el menor ID. Se normalizan teléfonos y no se repite el del padre.
4. Si un padre tiene varios hijos en el mismo subgrupo, recibe **un solo mensaje** con todos los nombres.
5. Se evita repetir el teléfono del titular como contacto adicional **dentro de la familia**. No hay deduplicación global entre familias.
6. Se crea **un registro de trazabilidad por hijo de las familias con destinatarios**, aunque haya varios WhatsApp. El POST HTTP no espera a json.pe: encola un job por destinatario para no saturar nginx (504).
7. El enlace del mapa (`subgrupos.url_mapa`) lo pega el coordinador. Cada subgrupo puede tener un mapa distinto. Si el aviso lo usa, al enviar se guarda para el próximo. Un cierre sin mapa no borra el enlace anterior.
8. Con plantilla y sin variables se aplica el formato fijo (hija, hijo, hijo(a) o plural según los alumnos); con variables sustituye `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` y `{mapa}`. Un comunicado sin plantilla conserva su redacción y admite variables. El backend exige enlace cuando el GPS del subgrupo está habilitado y el texto usa `{mapa}` o el formato fijo; el frontend calcula esa exigencia por formato y puede pedirlo aun con GPS deshabilitado. Las coordenadas de publicación siguen siendo obligatorias.
9. Usar `QUEUE_CONNECTION=database` o `redis` y `php artisan queue:work`. Con `sync` el job usa `afterResponse`: evita esperar al proveedor para responder, pero sigue en el proceso PHP y no ofrece las garantías de una cola asíncrona.

---



## Configuración WhatsApp (`.env`)

```env
WHATSAPP_API_URL=https://api.whatsapp.json.pe/send/text
WHATSAPP_TOKEN=tu_token_aqui
QUEUE_CONNECTION=database
```

Sin `WHATSAPP_TOKEN`, el envío falla y la notificación queda en estado `fallo`. Sin worker de cola, los jobs quedan en la tabla `jobs` hasta procesarlos.

---



## Rutas


| Método | Ruta                               | Nombre                        |
| ------ | ---------------------------------- | ----------------------------- |
| GET    | `/trazabilidad`                    | `trazabilidad.index`          |
| GET    | `/trazabilidad/mensaje/{subgrupo}` | `trazabilidad.mensaje`        |
| POST   | `/trazabilidad/mensaje/{subgrupo}` | `trazabilidad.enviar-mensaje` |


---



## API móvil (lectura)

- `GET /api/v1/endpoint/trazabilidad` — listado (filtros: `grupo_id`, `subgrupo_id`, `hijo_id`)
- `GET /api/v1/endpoint/trazabilidad/{id}` — detalle

Requiere Sanctum, pero el [controlador móvil](../../app/Http/Controllers/Api/TrazabilidadController.php) no aplica autorización por grupo o alumno. Los parámetros son filtros, no permisos. Validar ese aislamiento con pruebas antes de asumir que el acceso móvil replica el web.

---



## Funcionalidades eliminadas

- Rutas públicas `/nfc/{dni}`, `/nfc/{dni}/confirmar`, `/nfc/{dni}/fichas`
- Escáner NFC admin (`Scanner.jsx`, `procesarEscaneo`)
- CRUD resource de trazabilidad (`create`, `edit`, `show`, etc.)
- Bulk insert al “configurar mensaje” sin enviar
- Dependencia de sesión `mensaje_notificacion`

---



## Relación con pulseras NFC

Las pulseras físicas usan `/ficha/{token}` (ficha pública). Ese flujo es independiente de trazabilidad; ver [pulseraNFC.md](./pulseraNFC.md).

Los mensajes al celular del estudiante usan el cronograma del grupo, no este itinerario, y no registran GPS. Ver [mensajes-alumnos.md](./mensajes-alumnos.md).

---



## Límites

La escritura del enlace, el registro de trazabilidad y el encolado no son atómicos: el enlace puede guardarse antes de detectar que faltan destinatarios y los registros pueden persistir si falla el encolado tras confirmar la transacción. Antes de reintentar un envío reportado como fallido, revisar las notificaciones y el registro para evitar mensajes duplicados. El formulario evalúa las coordenadas como valores booleanos y puede impedir enviar con `0`, que sí acepta la validación del servidor.


| Síntoma                   | Causa probable                                    |
| ------------------------- | ------------------------------------------------- |
| “No hay padres inscritos” | No hay participantes asignados al subgrupo o sus inscripciones no tienen un padre válido |
| “Nadie … tiene teléfono”  | `users.phone` vacío y contactos sin teléfono      |
| 504 Gateway Time-out      | El POST esperaba a json.pe por cada padre. Debe encolarse; verificar `QUEUE_CONNECTION` y `queue:work`. |
| Aviso registrado pero no llega WhatsApp | Si sigue `encolado`, comprobar worker y cola; si queda `fallo`, comprobar token y respuesta de json.pe |
| “El campo url mapa debe ser una URL válida” | El enlace no empieza con `http://` o `https://` |
| “Pega el enlace de seguimiento GPS” | GPS está habilitado y el texto no tiene variables o incluye `{mapa}`, pero falta enlace |
| “Data too long for column mensaje” | Columna antigua `VARCHAR(255)`; debe ser `TEXT`. Correr migraciones. |


---



## Futuras mejoras

- Permitir que el **Tour Coordinador** (`rol = 3`) envíe mensajes solo a sus subgrupos asignados.
- Historial de envíos por subgrupo en el panel.
- Reintentar envíos fallidos desde notificaciones.

## Decisiones técnicas

**Fecha:** Agosto 2026

### Contactos de emergencia sin cuenta de usuario

**Por qué:** Los familiares extra solo necesitan el WhatsApp del viaje. Registrarlos como `users` implicaría login, roles y permisos que no usan.

**Alternativa descartada:** Vincular el hijo a varios padres. Rompe la regla de un `user_id` por hijo y complica inscripciones.

### Atajos de mensaje desde el itinerario del grupo

**Fecha:** Septiembre 2026

**Por qué:** Los textos fijos (bus, hotel, almuerzo) no coincidían con el programa real del viaje. El itinerario ya se carga por grupo y fecha; reutilizarlo evita duplicar mensajes y mantiene un solo lugar de edición (`Grupos/Itinerario`).

**Alternativa descartada:** Seguir con chips hardcodeados o un CRUD aparte de atajos. Duplicaría lo que el coordinador ya escribe en el itinerario.

### WhatsApp de trazabilidad en cola, no en el POST

**Fecha:** Septiembre 2026

**Por qué:** esperar al proveedor por cada destinatario bloqueaba al operador y podía producir `504`. El POST registra `trazabilidad` y encola `SendTrazabilidadWhatsAppJob`. Se crea primero la notificación `encolado` y el job la cierra como `enviado` o `fallo`, sin pasar por `pendiente` (reservado al flujo Twilio).

**Alternativa descartada:** Subir `fastcgi_read_timeout` en nginx. Enmascara el problema y sigue bloqueando al coordinador.

## Relación con la operación actual

El itinerario también alimenta [Modos NFC](modos-nfc.md), que mantiene un aviso activo por subgrupo. El envío de trazabilidad no sustituye esa configuración. Sus notificaciones alimentan [Monitoreo](monitoreo.md). Para temporizar un aviso se usa [Avisos programados](avisos-programados.md).

Las coordenadas registradas en trazabilidad no son la fuente del iframe familiar actual: el mapa del hijo usa el enlace de su subgrupo. Ver [Ubicación del alumno](ubicacion_alumno.md).
