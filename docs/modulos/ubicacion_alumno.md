# Ubicación del alumno

## Resumen

Permitir a la familia consultar el mapa compartido de su subgrupo y los avisos registrados del recorrido.

## Flujo

Seleccionar hijo y viaje, luego **Ver mapa**. `LocationModal` incrusta `subgrupos.url_mapa` si es HTTP(S) y el GPS del subgrupo no está deshabilitado. No sustituye ese enlace por el dispositivo del grupo; tiene desactivados el mapa por coordenadas y su actualización manual. El mapa familiar de equipaje, en cambio, usa `grupos.url_mapa_gps` y `grupos.gps_activo`.

El modal pide los puntos del grupo seleccionado a `/hijo-location/{hijo}/checkpoints?grupo_id=...` y muestra los registrados. El servicio también devuelve pendientes, y el PDF puede incluirlos. Un punto registrado no certifica una posición física individual ni una entrega de WhatsApp.

El modal de equipaje pide `visibility=luggage` y usa su propio [PDF de seguimiento](equipaje.md), distinto del reporte de alumno y del PDF público de la etiqueta.

## Acceso

| GET | Uso |
| --- | --- |
| `/hijo-location/{hijo}/last` | Coordenadas del dispositivo del grupo; permiso `canManageHijoEquipaje` |
| `/hijo-location/{hijo}/checkpoints` | Recorrido del alumno/grupo; `canManageHijoEquipaje`, visibilidad `child` (por defecto) o `luggage` |
| `/hijo-location/{hijo}/checkpoints/pdf` | PDF de alumno; `canManageHijoEquipaje`, tras terminar el primer día |
| `/hijo-location/{hijo}/history` | Historial de geolocalización; solo propietario del hijo |
| `/hijo-location/{hijo}/stats` | Estadísticas del historial; solo propietario |

Son rutas de sesión web. `canManageHijoEquipaje` consulta los hijos propios o, si es TC, los inscritos en subgrupos asignados a ese TC; no concede acceso global por ser admin o doctor. `/api/hijo-location` en el archivo de rutas **web** ofrece alias de `last`, `history` y `stats`. No hay ruta web de simulación GPS.

## Reglas de negocio

- La inscripción se selecciona priorizando viaje en curso y luego la más reciente, salvo grupo explícito en la consulta de recorrido.
- Los estados de presentación distinguen viaje sin confirmar, antes, en curso y finalizado.
- El enlace del hijo depende del subgrupo y su habilitación. Equipaje usa el enlace del grupo.
- El `last` web consulta `GpsService::forGroup` con `gps_device_id` y habilitación del grupo; no lee Redis ni trazabilidad. Devuelve ubicación nula sin dispositivo/coordenadas y `503` si falla la consulta.
- El PDF requiere fechas y que haya terminado el primer día en `America/Lima`.
- Ausencia de todo el viaje deja el recorrido vacío.
- El recorrido se construye desde itinerario y escaneos/envíos registrados; un aviso no acredita una posición individual del teléfono.
- Redis e historial móvil siguen siendo subsistemas separados; no alimentan el iframe familiar.

## Referencias y pruebas

- [Modal alumno](../../resources/js/Components/LocationModal.jsx), [modal equipaje](../../resources/js/Components/EquipajeStatusModal.jsx), [estados de viaje](../../resources/js/utils/tripPresentation.js), [controlador web](../../app/Http/Controllers/HijoLocationController.php), [GPS](../../app/Services/GpsService.php) y [recorrido](../../app/Services/TripTrackingService.php).
- [HijoLocationTest](../../tests/Feature/HijoLocationTest.php) comprueba dispositivo, indisponibilidad, aislamiento web y ausencia de simulación. [TripCheckpointsTest](../../tests/Feature/TripCheckpointsTest.php) cubre orden, visibilidad, separación por alumno/grupo y PDF. La prueba `test_last_location_prefers_redis_over_trazabilidad` en [MisViajesTest](../../tests/Feature/MisViajesTest.php) refleja una expectativa anterior, distinta de la implementación web actual; revisar esa prueba antes de usarla como contrato.

## Tablas relacionadas

`hijos`, `inscripciones`, `grupos`, `subgrupos`, `grupo_itinerarios`, `nfc_mode_scans`; `geolocalizacion` para historial y estadísticas. El proveedor externo aporta coordenadas de dispositivos.

## Límites

- Sin subgrupo/enlace habilitado, o si el proveedor no admite iframe, el mapa familiar puede no mostrar ubicación aunque haya coordenadas del dispositivo disponibles.
- La [API móvil](../../routes/api.php) usa Sanctum y [otro controlador de ubicación](../../app/Http/Controllers/Api/HijoLocationController.php): su `last` lee trazabilidad; historial y estadísticas consultan `geolocalizacion`. Las rutas de [geolocalización móvil](../../app/Http/Controllers/Api/GeolocalizacionController.php) manejan por separado la ingesta y consulta con Redis/BD. Nada de ello alimenta el iframe.
- Hallazgo de autorización: la API móvil autentica, pero los controladores de ubicación/geolocalización no replican la comprobación web de acceso al alumno; la ingesta también identifica al alumno sin verificar su titularidad. Validar el alcance de lectura y escritura por alumno/grupo y añadir pruebas de aislamiento entre cuentas antes de considerarla equivalente al acceso web.

## Relación con otros módulos

[GPS rápido](gps-rapido.md), [visores GPS](visores-gps.md), [modos NFC](modos-nfc.md), [equipaje](equipaje.md).
