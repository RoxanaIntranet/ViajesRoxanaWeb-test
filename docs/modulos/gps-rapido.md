# GPS rápido y ubicaciones manuales

## Resumen

Configurar enlaces GPS de subgrupos y grupos, habilitar seguimiento y mantener puntos manuales reutilizables desde una pantalla.

## Flujo

En `/gps-rapido`, elegir destino, pegar una URL o seleccionar un punto existente, ajustar la habilitación y guardar. El mapa familiar del alumno consulta `subgrupos.url_mapa`; el de equipaje consulta `grupos.url_mapa_gps`. Esta pantalla no escribe `grupos.url_mapa_equipaje` (usado en avisos y ficha NFC de maleta) ni cambia `gps_device_id` (configurado en el formulario de grupo para la API de coordenadas).

Una ubicación manual tiene nombre, icono y coordenadas. Su enlace permanece igual al editar el punto. No captura automáticamente la posición del teléfono. Crear un punto no lo asigna al destino: seleccionarlo y guardar.

## Acceso

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/gps-rapido` | Admin |
| PATCH | `/subgrupos/{subgrupo}/gps` | Admin |
| PATCH | `/grupos/{grupo}/gps-device` | Admin; URL y habilitación |
| POST | `/gps-manual` | Admin |
| PATCH/DELETE | `/gps-manual/{id}` | Admin |
| GET | `/gps-manual/{gpsManual}` | Público por token, sin sesión |

## Reglas de negocio

- URL opcional, válida y hasta 500 caracteres; `gps_activo` obligatorio.
- Nombre manual hasta 100 caracteres; iconos `pin`, `bus`, `hotel`, `plane`, `activity`.
- Latitud entre -90 y 90; longitud entre -180 y 180.
- Eliminar limpia referencias que terminan en la ruta del punto en `subgrupos.url_mapa` y `grupos.url_mapa_gps`; no cambia la habilitación ni limpia `url_mapa_equipaje` o referencias desde un visor.
- Las URLs públicas usan `APP_URL`, accesible a las familias.

## Referencias y pruebas

- [Pantalla](../../resources/js/Pages/GpsRapido/Index.jsx), [controlador](../../app/Http/Controllers/GpsRapidoController.php), [escritura del grupo](../../app/Http/Controllers/GrupoController.php) y [del subgrupo](../../app/Http/Controllers/SubgrupoController.php).
- [CRUD manual](../../app/Http/Controllers/GpsManualController.php), [modelo](../../app/Models/GpsManual.php) y [vista pública](../../resources/views/gps/manual.blade.php). `gps_manuales` registra `updated_by`; los destinos guardan la URL, no una relación a este modelo.
- [GpsServiceTest](../../tests/Feature/GpsServiceTest.php) cubre el proveedor, no este CRUD. No se encontró una prueba dedicada de alta/edición/baja del punto ni del guardado desde esta pantalla.

## Límites

Un punto manual publica un marcador fijo con Leaflet y teselas de OpenStreetMap; no mide movimiento ni está protegido por el interruptor del destino. Cualquiera con el enlace puede abrirlo. Una URL válida tampoco garantiza que una fuente externa permita incrustación; comprobar el acceso desde el dispositivo familiar.

## Relación con otros módulos

[Visores GPS](visores-gps.md), [ubicación del alumno](ubicacion_alumno.md), [equipaje](equipaje.md), [configuración](../operacion.md#gps-y-nfc).
