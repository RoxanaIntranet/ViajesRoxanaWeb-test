# Ubicación del alumno

## Objetivo

Permitir a la familia consultar el mapa compartido de su subgrupo y los avisos registrados del recorrido.

## Descripción general

La vista actual `LocationModal` usa `subgrupos.url_mapa` si es HTTP(S) y el GPS del subgrupo está habilitado. Se muestra mediante iframe. No sustituye ese enlace por el GPS del grupo: la ubicación del estudiante corresponde a su subgrupo.

El endpoint web de última posición sigue disponible, pero actualmente consulta `GpsService::forGroup`. No busca primero trazabilidad ni usa Redis como respaldo. El modal tiene desactivados el mapa de coordenadas y la actualización manual (`showMap = false`, `canRefresh = false`).

## Flujo del módulo

Inicio → hijo seleccionado → Ver mapa → inscripción relevante → enlace del subgrupo. En paralelo, consulta `/hijo-location/{hijo}/checkpoints?grupo_id=...` para cargar avisos del recorrido. La interfaz del hijo filtra para mostrar solo registrados, aunque el servicio también construye pendientes.

## Rutas y permisos

| GET | Uso |
| --- | --- |
| `/hijo-location/{hijo}/last` | Coordenadas del dispositivo del grupo; permiso `canManageHijoEquipaje` |
| `/hijo-location/{hijo}/checkpoints` | Recorrido del alumno/grupo; admite `visibility=child` o `luggage` |
| `/hijo-location/{hijo}/checkpoints/pdf` | PDF del recorrido del hijo tras terminar el primer día |
| `/hijo-location/{hijo}/history` | Historial de geolocalización; solo propietario del hijo |
| `/hijo-location/{hijo}/stats` | Estadísticas del historial; solo propietario |

También existen alias de última ubicación, historial y estadísticas bajo `/api/hijo-location`, con sesión web. Las rutas móviles bajo `/api/v1/endpoint` usan otros controladores; no se debe asumir que devuelven lo mismo. No hay rutas web de simulación GPS.

## Reglas de negocio

- La inscripción se selecciona priorizando viaje en curso y luego la más reciente, salvo grupo explícito en la consulta de recorrido.
- Los estados de presentación distinguen viaje sin confirmar, antes, en curso y finalizado.
- El enlace del hijo depende del subgrupo y su habilitación. Equipaje usa el enlace del grupo.
- El endpoint `last` devuelve ubicación nula si no tiene dispositivo/coordenadas; devuelve 503 si falla la consulta GPS.
- El PDF requiere fechas y que haya terminado el primer día en `America/Lima`.
- Ausencia de todo el viaje deja el recorrido vacío.
- El recorrido se construye desde itinerario y escaneos/envíos registrados; un aviso no acredita una posición individual del teléfono.
- Redis e historial móvil siguen siendo subsistemas separados; no alimentan el iframe familiar.

## Archivos importantes

`resources/js/Components/LocationModal.jsx`, `resources/js/Components/EquipajeStatusModal.jsx`, `resources/js/utils/tripPresentation.js`, `resources/js/utils/monitoringStatus.js`, `app/Http/Controllers/HijoLocationController.php`, `app/Services/GpsService.php`, `app/Services/TripTrackingService.php`.

## Tablas relacionadas

`hijos`, `inscripciones`, `grupos`, `subgrupos`, `grupo_itinerarios`, `nfc_mode_scans`; `geolocalizacion` para historial y estadísticas. El proveedor externo aporta coordenadas de dispositivos.

## Decisiones técnicas

El enlace compartido representa el seguimiento del subgrupo. Las coordenadas del proveedor y el historial móvil se consultan por vías distintas. El recorrido conserva los avisos procesados del viaje.

## Posibles errores

Sin subgrupo/enlace, GPS deshabilitado, proveedor que bloquea iframe, falta de permiso, fallo del proveedor o PDF solicitado antes de terminar el primer día.

## Relación con otros módulos

[GPS rápido](gps-rapido.md), [visores GPS](visores-gps.md), [modos NFC](modos-nfc.md), [equipaje](equipaje.md).
