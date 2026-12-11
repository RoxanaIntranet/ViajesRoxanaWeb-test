# Modos NFC por itinerario y subgrupo

## Resumen

Preparar el aviso familiar que se envía al escanear la pulsera del alumno o su etiqueta de maleta. Cada subgrupo puede tener un mensaje distinto activo.

`/nfc-modes` abre `NfcModes/Index` mediante `NfcItinerarioController`. Lista grupos activos cuyas fechas incluyen hoy. Dentro del grupo se elige día, mensaje de su itinerario, visibilidad y subgrupos.

Activar reemplaza el aviso solo en los subgrupos seleccionados; los demás conservan el suyo. El envío inmediato por subgrupo o a un alumno no cambia lo que está activo.

## Flujo

```text
Admin → grupo → mensaje del itinerario → subgrupos + visibilidad → activar
  → nfc_avisos_subgrupo (un aviso por subgrupo)
Admin o TC abre /ficha/{token} o /ficha/maleta/{token}
  → FichaPublicaNfcController → NfcAutomaticModeService::handle
  → inscripción del alumno → aviso de su subgrupo
  → nfc_mode_scans → SendTrazabilidadWhatsAppJob → notificaciones
```

La pantalla muestra avance por mensaje, total y faltantes, y los últimos 12 registros del grupo. Es avance de procesamiento, no confirmación de lectura de WhatsApp.

**Enviar a una hora** es otra acción: no enciende el aviso del escaneo. Ver estados, deduplicación y requisitos del worker en [Avisos programados](avisos-programados.md).

## Acceso

La configuración requiere `auth` y `admin`.

| Método | Ruta | Acción |
| --- | --- | --- |
| GET | `/nfc-modes` | Grupos en curso |
| GET | `/nfc-modes/grupo/{grupo}` | Itinerario, avisos y avance |
| POST | `/nfc-modes/grupo/{grupo}/activar` | Activa en subgrupos seleccionados |
| POST | `/nfc-modes/grupo/{grupo}/desactivar` | Desactiva ese mensaje donde está activo |
| DELETE | `/nfc-modes/grupo/{grupo}/subgrupo/{subgrupo}` | Retira el aviso del subgrupo |
| POST | `/nfc-modes/grupo/{grupo}/enviar` | Envía a subgrupos o a `hijo_id`; admite `force_resend` |
| POST | `/nfc-modes/grupo/{grupo}/programar` | Deja el mensaje para una hora de Perú, sin encender el escaneo |
| PATCH | `/nfc-modes/grupo/{grupo}/programar/{envio}/cancelar` | Cancela la alarma si sigue programada |

## Reglas de negocio

- Mensaje y subgrupos deben pertenecer al grupo; el envío individual exige inscripción en él.
- Solo administrador o TC dispara el automático. Doctor, padre y visitante no lo encolan. La comprobación del TC en `handle` es por rol, no por asignación al subgrupo; abrir una ficha con esa sesión puede escribir un punto y encolar avisos, aunque no se pulse un botón.
- Se necesita hijo vinculado, inscripción y aviso del subgrupo. Una preinscripción sola no tiene destinatario familiar.
- Se deduplica por evento, alumno, grupo y día. Un bloqueo de 45 segundos evita recargas de la misma pulsera; otro bloqueo y una transacción protegen envíos concurrentes. El reenvío manual omite la deduplicación ordinaria.
- Ausencia de todo el viaje y exclusión registrada para la actividad impiden enviar; el reenvío no elimina esas exclusiones.
- Reciben el titular y el primer contacto de emergencia, sin repetir teléfono. El automático no filtra por `recibe_notificaciones`, a diferencia de [Trazabilidad](trazabilidad.md). Sin contactos estructurados usa el primer número antiguo de `nums_emergencia`. El envío masivo procesa por alumno, no consolida hermanos en un solo mensaje.
- El escaneo de pulsera de alumno que llega a registrarse marca asistencia de hoy si tiene subgrupo en curso. Maleta y envío grupal no confirman presencia física.
- Sin destinatarios queda `skipped`; con todos los jobs encolados, `queued`; con errores de encolado, `failed`. Encolado no significa entregado ni leído.
- El botón manual **Enviar WhatsApp a Apoderado** sigue siendo independiente y admite administrador, TC o doctor.

### Mapa y recorrido

Visibilidad: `child`, `luggage` o `internal`. Activar también actualiza la visibilidad del mensaje del itinerario. Los registros guardan su propia visibilidad y nombre del evento.

WhatsApp usa el enlace del subgrupo habilitado para la pulsera de alumno; para maleta usa `grupos.url_mapa_equipaje`. Sin enlace recurre a `GpsService::mapUrl` (dispositivo del grupo o enlace general del proveedor). Admite `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` y `{mapa}`. La plantilla fija dice hija, hijo o hijo(a) según `hijos.genero`; sin género guardado queda hijo(a).

`TripTrackingService` construye el recorrido con itinerario y registros del alumno. La vista del hijo muestra solo avisos registrados, aunque el servicio devuelve también pendientes. Grupos sin itinerario conservan compatibilidad con pendientes de modos antiguos.

## Referencias y pruebas

- [Controlador](../../app/Http/Controllers/NfcItinerarioController.php), [servicio por subgrupo](../../app/Services/NfcItinerarioAvisoService.php), [automático](../../app/Services/NfcAutomaticModeService.php) y [recorrido](../../app/Services/TripTrackingService.php).
- [Listado](../../resources/js/Pages/NfcModes/Index.jsx), [operación del grupo](../../resources/js/Pages/NfcModes/Show.jsx) y [resultado del escaneo](../../resources/js/Pages/FichaPublicaNfc/AutomaticModeResult.jsx).
- [NfcItinerarioAvisoTest](../../tests/Feature/NfcItinerarioAvisoTest.php): aislamiento de buses, alcance por asistencia, duplicado entre TC y título familiar. [NfcModeTest](../../tests/Feature/NfcModeTest.php) y [TripCheckpointsTest](../../tests/Feature/TripCheckpointsTest.php) incluyen cobertura de modos y puntos heredados.

## Tablas relacionadas

`nfc_avisos_subgrupo`, `grupo_itinerarios`, `nfc_mode_scans`, `inscripciones`, `presencias_viaje`, `contactos_emergencia`, `notificaciones`. El escaneo actual usa `grupo_itinerario_id`, con `nfc_mode_id` nulo.

## Decisiones técnicas y compatibilidad

El itinerario prepara textos por viaje y activa buses independientemente. Se conservan `NfcModeController`, `NfcEventGroupController`, sus rutas, tablas y `GestionModos.jsx` para compatibilidad. No son la pantalla servida por GET /nfc-modes y el escaneo automático ya no busca un modo global activo.

## Límites

Sin viaje actual no aparece el grupo en el listado; el detalle comprueba que el grupo esté activo, no la misma ventana de fechas. El servicio de escaneo busca el aviso persistido por inscripción, grupo y subgrupo, sin verificar la fecha del itinerario ni exigir viaje en curso para enviar. Desactivar los avisos al terminar su uso; la presencia sí tiene una comprobación separada de viaje en curso.

Sin subgrupo o aviso activo la ficha abre sin envío. Sin worker, los avisos permanecen en cola. El resumen puede incluir registros sin destinatarios o fallidos: verificar las notificaciones para distinguir el procesamiento del resultado del proveedor. Para permisos de ficha y privacidad, ver [Pulseras NFC](pulseraNFC.md#límites).

## Relación con otros módulos

[Pulseras NFC](pulseraNFC.md), [itinerario y cronograma](itinerario-cronograma.md), [monitoreo](monitoreo.md), [GPS rápido](gps-rapido.md).
