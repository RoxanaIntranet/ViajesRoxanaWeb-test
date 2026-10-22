# Módulo de mensajes a alumnos

## Objetivo

Enviar un WhatsApp breve al celular propio de los alumnos de un subgrupo durante un viaje activo. Es un canal operativo distinto de Trazabilidad: no avisa a padres, no usa el itinerario y no registra ubicación GPS. Los textos preparados viven en el **cronograma del grupo**.

## Flujo

1. En **Gestión de Grupos**, el menú del grupo abre **Cronograma** (debajo de Itinerario).
2. Ahí se cargan los avisos del viaje, un bloque por día, con hora y mensaje. La lista es del grupo: todos sus subgrupos la comparten.
3. Durante el viaje, el administrador entra a **Seguimiento → Mensajes a alumnos**.
4. Elige un subgrupo cuyo viaje está en curso hoy.
5. Elige un aviso del cronograma (por defecto el día de hoy) o escribe el mensaje. Puede insertar `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` o `{mapa}`, y retocar el texto antes de enviar.
6. Revisa qué alumnos tienen celular y confirma.
7. El POST encola un WhatsApp por número único. `queue:work` envía mediante json.pe y registra el resultado en `notificaciones`.

El mensaje se conserva tal como fue escrito; no se agrega la plantilla de seguimiento de padres. `{hijo}` usa el primer nombre. `{hora}` es la hora de Lima del envío, no la hora cargada en el cronograma. Si varios alumnos comparten celular, se envía una vez y se reúnen sus nombres.

La hora del cronograma solo ordena el día y arma la etiqueta del select (`18:00 — En 5 minutos realizaremos la sesión de fotos`). El WhatsApp sale cuando el coordinador confirma, para que un aviso de «en 5 minutos» coincida con el momento real.

## Reglas

- Solo aparecen subgrupos activos cuyo grupo incluye la fecha de hoy.
- El destinatario es `hijos.celular`, almacenado con código de país.
- Los alumnos sin celular se muestran, pero no reciben el envío.
- Si ningún alumno tiene celular, no se encola nada.
- El límite es 1500 caracteres.
- El enlace solo se pide si el texto contiene `{mapa}`. Al guardarlo, se reutiliza `subgrupos.url_mapa`.
- No se crea una fila en `trazabilidad`: un aviso operativo no debe modificar la ubicación que ve la familia.
- Los envíos se deduplican por teléfono normalizado.
- El cronograma se carga una vez por grupo. Un aviso nuevo debe ir después del último del día; al editar una hora, el resto del día no se recorre.
- Esos avisos no entran en `grupo_itinerarios`. Trazabilidad y la ficha NFC siguen leyendo solo el itinerario.

## Rutas y archivos

| Método | Ruta | Nombre |
| --- | --- | --- |
| GET | `/grupos/{grupo}/cronograma` | `grupos.cronograma.index` |
| POST | `/grupos/{grupo}/cronograma` | `grupos.cronograma.store` |
| PUT | `/grupos/{grupo}/cronograma/{grupoCronograma}` | `grupos.cronograma.update` |
| DELETE | `/grupos/{grupo}/cronograma/{grupoCronograma}` | `grupos.cronograma.destroy` |
| GET | `/mensajes-alumnos` | `mensajes-alumnos.index` |
| GET | `/mensajes-alumnos/{subgrupo}` | `mensajes-alumnos.mensaje` |
| POST | `/mensajes-alumnos/{subgrupo}` | `mensajes-alumnos.enviar` |

- `app/Http/Controllers/GrupoCronogramaController.php`
- `app/Models/GrupoCronograma.php`
- `resources/js/Pages/Grupos/Cronograma.jsx`
- `app/Http/Controllers/MensajeAlumnoController.php`
- `resources/js/Pages/MensajesAlumnos/Index.jsx`
- `resources/js/Pages/MensajesAlumnos/Mensaje.jsx`
- `app/Services/WhatsAppService.php`
- `app/Jobs/SendTrazabilidadWhatsAppJob.php`

`grupo_cronogramas` guarda `grupo_id`, `fecha`, `hora` y `mensaje`. Al borrar el grupo, los avisos se borran con él.

Las rutas están dentro de `auth` + `admin`, igual que Trazabilidad.
