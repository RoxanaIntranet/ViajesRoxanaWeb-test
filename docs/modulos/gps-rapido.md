# GPS rápido y ubicaciones manuales

## Objetivo

Configurar enlaces GPS de subgrupos y grupos, habilitar seguimiento y mantener puntos manuales reutilizables desde una pantalla.

## Descripción general y flujo

Admin → `/gps-rapido` → destino → URL o ubicación manual + habilitado → Guardar. El alumno consulta el enlace del subgrupo; equipaje usa el del grupo. Esta pantalla edita enlaces y `gps_activo`, no asigna un dispositivo nuevo del proveedor.

Una ubicación manual tiene nombre, icono y coordenadas. Su enlace permanece igual al editar el punto. No captura automáticamente la posición del teléfono. Crear un punto no lo asigna al destino: seleccionarlo y guardar.

## Pantallas y rutas

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/gps-rapido` | Admin |
| PATCH | `/subgrupos/{subgrupo}/gps` | Admin |
| PATCH | `/grupos/{grupo}/gps-device` | Admin; URL y habilitación |
| POST | `/gps-manual` | Admin |
| PATCH/DELETE | `/gps-manual/{id}` | Admin |
| GET | `/gps-manual/{gpsManual}` | Público |

## Reglas de negocio

- URL opcional, válida y hasta 500 caracteres; `gps_activo` obligatorio.
- Nombre manual hasta 100 caracteres; iconos `pin`, `bus`, `hotel`, `plane`, `activity`.
- Latitud entre -90 y 90; longitud entre -180 y 180.
- Eliminar un punto limpia coincidencias en `subgrupos.url_mapa` y `grupos.url_mapa_gps`.
- Las URLs públicas usan `APP_URL`, accesible a las familias.

## Archivos importantes

`app/Http/Controllers/GpsRapidoController.php`, `app/Http/Controllers/GpsManualController.php`, `app/Http/Controllers/GrupoController.php`, `app/Http/Controllers/SubgrupoController.php`, `app/Models/GpsManual.php`, `resources/js/Pages/GpsRapido/Index.jsx`, `resources/views/gps/manual.blade.php`.

## Tablas relacionadas

`gps_manuales`, `grupos`, `subgrupos`. El punto registra `updated_by`; el destino guarda enlace y habilitación.

## Decisiones técnicas

La ruta propia permite editar coordenadas conservando URL. Un punto manual solo cambia al editarlo; una fuente externa se actualiza según su proveedor.

## Posibles errores

URL inválida, coordenadas fuera de rango, GPS deshabilitado o dominio local. Una URL válida no garantiza que el proveedor permita incrustarla en un iframe.

## Relación con otros módulos

[Visores GPS](visores-gps.md), [ubicación del alumno](ubicacion_alumno.md), [equipaje](equipaje.md), [configuración](../GPS_NFC_CONFIGURACION.md).
