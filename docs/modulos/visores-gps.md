# Visores GPS

## Objetivo

Compartir una URL pública estable cuyo mapa fuente puede cambiar sin reenviar el enlace a las familias.

## Descripción general y flujo

Admin → `/visores-gps` → destino (subgrupo o grupo) + `url_origen` → `VisorGpsController` → `visores_gps` → vincular enlace público y habilitar GPS. La familia abre `/gps-visor/{visorGps}`, página pública de consulta.

## Pantallas y rutas

GET/POST `/visores-gps` para listar/crear; PATCH/DELETE `/visores-gps/{id}` para editar/borrar. Requieren administrador. GET `/gps-visor/{visorGps}` es público.

## Reglas de negocio

- Un visor por destino. Crear para un destino existente actualiza su fuente conservando el enlace.
- Editar no puede ocupar el destino de otro visor.
- Fuente obligatoria: URL hasta 1000 caracteres; nombre opcional hasta 100.
- Subgrupo: escribe `url_mapa` y habilita `gps_activo`.
- Grupo: sincroniza `url_mapa_gps` y `url_mapa_equipaje`, y habilita `gps_activo`.
- Cambiar destino retira el enlace del anterior si aún lo usa.
- Eliminar limpia sus referencias en grupos y subgrupos.
- URL pública construida con `APP_URL`.

## Archivos importantes

`app/Http/Controllers/VisorGpsController.php`, `app/Models/VisorGps.php`, `resources/js/Pages/VisoresGps/Index.jsx`, `resources/views/gps/visor.blade.php`.

## Tablas relacionadas

`visores_gps`, `grupos`, `subgrupos`.

## Decisiones técnicas

Se separa el enlace distribuido de la fuente editable; vinculación y desvinculación se realizan dentro de transacciones.

## Posibles errores

Destino ocupado, fuente inválida/inaccesible o dominio mal configurado. El visor no garantiza que el proveedor permita incrustación ni convierte fuentes privadas en públicas.

## Relación con otros módulos

[GPS rápido](gps-rapido.md), [ubicación del alumno](ubicacion_alumno.md), [equipaje](equipaje.md).
