# Módulo de Trazabilidad

## Objetivo

Notificar por WhatsApp a los padres de participantes inscritos en el grupo y asignados a un **subgrupo** sobre la ubicación y el estado de sus hijos durante un viaje activo.

---

## Descripción general

El coordinador o administrador:

1. Entra a **Trazabilidad** y ve los subgrupos con viaje en curso hoy.
2. Elige un subgrupo, selecciona un mensaje del **itinerario del grupo** (según la fecha del viaje) o redacta uno, pega el **enlace del mapa** de ese subgrupo y confirma su ubicación GPS.
3. Al confirmar, el sistema envía WhatsApp al **padre de la cuenta** (`users.rol = 1`) y, aparte, a los **contactos de emergencia extra** del hijo que tengan notificaciones activas.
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
Formulario: select del itinerario del grupo (por fecha) + texto libre + enlace del mapa + GPS + vista previa de padres
        ↓
POST /trazabilidad/mensaje/{subgrupo}
        ↓
Registra trazabilidad por hijo (MySQL)
        ↓
Encola SendTrazabilidadWhatsAppJob por destinatario
        ↓
queue:work → WhatsApp json.pe + Notificacion (enviado / fallo)
```

---



## Archivos importantes


| Archivo                                           | Rol                                          |
| ------------------------------------------------- | -------------------------------------------- |
| `app/Http/Controllers/TrazabilidadController.php` | Orquesta el formulario y registra trazabilidad |
| `app/Jobs/SendTrazabilidadWhatsAppJob`            | Envía WhatsApp json.pe fuera del request HTTP |
| `app/Models/GrupoItinerario.php`                  | Mensajes del itinerario por grupo y fecha    |
| `app/Models/Trazabilidad.php`                     | Modelo con `subgrupo_id`                     |
| `app/Models/ContactoEmergencia.php`               | Familiares extra con opt-in de WhatsApp      |
| `app/Services/WhatsAppService.php`                | Envío vía `WHATSAPP_TOKEN` / json.pe         |
| `resources/js/Pages/Trazabilidad/Index.jsx`       | Lista de subgrupos                           |
| `resources/js/Pages/Trazabilidad/Mensaje.jsx`     | Formulario de envío                          |
| `routes/web.php`                                  | Rutas admin bajo middleware `auth` + `admin` |


---



## Tablas relacionadas

- `trazabilidad` — historial de eventos (mensaje + GPS por hijo)
- `grupo_itinerarios` — mensajes del viaje por grupo, fecha y hora; alimentan el select del formulario
- `contactos_emergencia` — familiares extra del hijo (opt-in de avisos)
- `subgrupos` — unidad operativa del mensaje; `url_mapa` es el enlace de seguimiento GPS de ese subgrupo
- `grupos` — fechas del viaje
- `inscripciones` — vínculo hijo ↔ grupo ↔ padre (`usuario_id`); `subgrupo_id` es la asignación operativa opcional
- `users` — padres con `rol = 1` y campo `phone`
- `notificaciones` — registro del envío WhatsApp. `mensaje` es `TEXT` para caber el texto del aviso (hasta 500 caracteres, con emojis).

---



## Reglas de negocio

1. Solo subgrupos **activos** cuyo grupo tenga `fecha_inicio <= hoy <= fecha_fin`.
2. El padre de la cuenta (`rol = 1`) recibe WhatsApp si tiene `users.phone`.
3. Los contactos de emergencia son **familiares extra** (máximo 2), distintos del padre que llena la ficha. Reciben WhatsApp solo con `recibe_notificaciones = true`. El teléfono se guarda con código de país (E.164, ej. `51987654321`) para que json.pe entregue el mensaje.
4. Si un padre tiene varios hijos en el mismo subgrupo, recibe **un solo mensaje** con todos los nombres.
5. Un mismo teléfono no se notifica dos veces (padre y contacto duplicado).
6. Se crea **un registro de trazabilidad por hijo**, aunque haya varios WhatsApp. El POST HTTP no espera a json.pe: encola un job por destinatario para no saturar nginx (504).
7. El enlace del mapa (`subgrupos.url_mapa`) lo pega el coordinador. Cada subgrupo puede tener un mapa distinto. Si el aviso lo usa, al enviar se guarda para el próximo. Un cierre sin mapa no borra el enlace anterior.
8. El formulario ofrece un select con los mensajes del **itinerario de ese grupo**, filtrados por fecha. En un viaje de varios días se elige el día (por defecto el de hoy) y luego el mensaje. Al elegirlo se copian el texto y si usa plantilla; ambos se pueden cambiar antes de enviar.
   - Con plantilla y sin huecos (`{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}`, `{mapa}`), el texto entra en el molde fijo: saludo, hijo, mapa y grupo. El mapa es obligatorio.
   - Sin plantilla, o si el texto ya trae alguno de esos huecos, el WhatsApp es ese texto y solo se rellenan los huecos. El mapa solo es obligatorio si aparece `{mapa}`.
   La visibilidad **Interno** no apaga la plantilla: solo oculta el punto en el recorrido del padre. Un comunicado a todos los padres se marca con **Deshabilitar plantilla** en el itinerario. Trazabilidad, la ficha NFC y el escaneo respetan esa marca. Un texto escrito a mano en trazabilidad sigue con plantilla hasta que se marque el check. El máximo es 1500 caracteres.
9. Requiere `QUEUE_CONNECTION=database` (o redis) y un worker `php artisan queue:work`. En producción, Supervisor lo mantiene activo en el servidor de DigitalOcean: en campo la señal es baja y el POST no puede esperar a json.pe. Con `sync`, el job corre después de responder al navegador (`afterResponse`) para evitar el 504, pero un subgrupo muy grande aún puede chocar con el tiempo máximo de PHP.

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

Las pulseras físicas usan `/ficha/{token}` (ficha pública). Ese flujo es independiente de trazabilidad; ver [pulseraNFC.md](./pulseraNFC.md).

Los mensajes al celular del estudiante usan el cronograma del grupo, no este itinerario, y no registran GPS. Ver [mensajes-alumnos.md](./mensajes-alumnos.md).

---



## Posibles errores


| Síntoma                   | Causa probable                                    |
| ------------------------- | ------------------------------------------------- |
| “No hay padres inscritos” | No hay participantes asignados al subgrupo o sus inscripciones no tienen un padre válido |
| “Nadie … tiene teléfono”  | `users.phone` vacío y contactos sin teléfono      |
| 504 Gateway Time-out      | El POST esperaba a json.pe por cada padre. Debe encolarse; verificar `QUEUE_CONNECTION` y `queue:work`. |
| Aviso registrado pero no llega WhatsApp | Cola sin worker, token vacío o json.pe lento; la notificación queda en `fallo` |
| “El campo url mapa debe ser una URL válida” | El enlace no empieza con `http://` o `https://` |
| “Pega el enlace de seguimiento GPS” | El tipo es seguimiento, o el texto incluye `{mapa}`, y el enlace está vacío |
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

**Por qué:** json.pe se llamaba en el mismo request, con cURL de hasta 60s por destinatario. Con un bus lleno nginx devolvía 504 Gateway Time-out, y en campo la señal es baja: el coordinador no puede quedarse esperando. El POST ahora solo persiste `trazabilidad` y encola `SendTrazabilidadWhatsAppJob`. Supervisor en DigitalOcean corre `queue:work` y envía fuera de esa petición. La notificación se crea en el job (enviado/fallo) para no mezclarla con el comando Twilio de pendientes NFC.

**Alternativa descartada:** Subir `fastcgi_read_timeout` en nginx. Enmascara el problema y sigue bloqueando al coordinador.

### Tipos de parte en el itinerario

**Fecha:** Octubre 2026

**Por qué:** La plantilla fija siempre ponía «Su hijo(a) {nombre}» delante del texto. Un aviso de bus (tiempo de llegada y mapa en la misma línea) y el cierre en el colegio (hijo dentro de la frase, sin mapa, con redes escritas a mano) no cabían en esa frase. Cada fila del itinerario elige el tipo. `seguimiento` conserva el molde anterior. Los demás envían el texto y solo rellenan `{hijo}`, `{padre}`, `{grupo}`, `{hora}` y `{mapa}`.

**Alternativa descartada:** Dejar que el coordinador redacte el WhatsApp completo en el bus, familia por familia. Con poca señal se equivoca el nombre y se pierde el aviso único por padre.

### Check para apagar la plantilla

**Fecha:** Noviembre 2026

**Por qué:** Un comunicado sin huecos («Estimados padres, mañana salimos a las 6») caía en el molde fijo y salía como «Su hijo(a) …» más el mapa. La visibilidad Interno no evita eso: solo decide si el punto se muestra en el recorrido del padre o de la maleta. Cada mensaje del itinerario guarda `usar_plantilla`. Trazabilidad copia esa marca al elegir el mensaje y permite cambiarla en el envío.

**Alternativa descartada:** Tratar Interno como «sin plantilla». Un parte interno de «subió al bus» dejaría de llevar el saludo y el mapa.

