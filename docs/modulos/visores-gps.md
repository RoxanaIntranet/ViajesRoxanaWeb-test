# Visores GPS

## Resumen

Compartir una URL pública estable cuyo mapa fuente puede cambiar sin reenviar el enlace a las familias.

## Flujo

En `/visores-gps`, seleccionar destino (subgrupo o grupo), elegir la fuente (`url_origen`), revisar la vista previa y guardar. Compartir la URL pública generada, no la fuente. La familia abre una página que incrusta la fuente en un iframe; el servidor no la descarga ni actúa como proxy.

## Acceso

`GET/POST /visores-gps` para listar/crear y `PATCH/DELETE /visores-gps/{id}` para editar/borrar requieren sesión y administración. `GET /gps-visor/{visorGps}` resuelve por token y no exige sesión.

## Reglas de negocio

- Un visor por destino. Crear para un destino existente actualiza su fuente conservando el enlace.
- Editar no puede ocupar el destino de otro visor.
- Fuente obligatoria: URL hasta 1000 caracteres; nombre opcional hasta 100.
- Subgrupo: escribe `url_mapa` y habilita `gps_activo`.
- Grupo: sincroniza `url_mapa_gps` y `url_mapa_equipaje`, y habilita `gps_activo`.
- Cambiar destino retira el enlace del anterior si aún lo usa.
- Eliminar limpia sus referencias en grupos y subgrupos; no restablece enlaces previos ni cambia `gps_activo`. Cambiar la fuente conserva el token.
- URL pública construida con `APP_URL`.

## Referencias y pruebas

- [Controlador](../../app/Http/Controllers/VisorGpsController.php), [modelo](../../app/Models/VisorGps.php), [migración](../../database/migrations/2026_10_28_000005_create_visores_gps_table.php), [pantalla](../../resources/js/Pages/VisoresGps/Index.jsx) y [vista pública](../../resources/views/gps/visor.blade.php).
- No se encontró una prueba dedicada del CRUD del visor, limpieza de referencias o render del iframe; comprobar crear, sustituir fuente, mover y borrar con destinos de prueba.

## Tablas relacionadas

`visores_gps`, `grupos`, `subgrupos`.

## Límites

- La vinculación y desvinculación son transaccionales, pero un visor por destino se comprueba en aplicación; la migración solo declara único el token.
- El enlace sigue siendo público aunque se deshabilite el GPS del destino o se borre el grupo/subgrupo: la ruta muestra el visor existente y la FK del destino queda nula. Para retirar el enlace, eliminar el visor; no confundir ocultar el mapa en la interfaz con revocar acceso.
- Usar fuentes HTTPS confiables que admitan iframes y probarlas sin sesión. La URL de origen llega al navegador y el iframe delega geolocalización, sujeta a permisos y políticas del navegador; no compartir fuentes con credenciales en la URL. Un visor no convierte una fuente privada en pública ni evita bloqueos de incrustación.

## Relación con otros módulos

[GPS rápido](gps-rapido.md), [ubicación del alumno](ubicacion_alumno.md), [equipaje](equipaje.md).
