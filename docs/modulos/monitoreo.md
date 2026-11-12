# Monitoreo del viaje

## Objetivo

Consultar por subgrupo presencia de hoy, comunicaciones familiares, alertas de salud, pulsera y equipaje, incluyendo plazas sin vinculación familiar.

## Descripción general y flujo

`/monitoreo` lista subgrupos con viaje en curso. Administrador: operación general; TC: sus subgrupos; doctor: grupos asignados, según `User::puedeVerMonitoreo`. No es un panel público para padres acompañantes.

Usuario autorizado → `/monitoreo/{subgrupo}` → `MonitoreoBusService` → inscritos + pendientes + presencias + notificaciones de hoy. Cambiar presencia usa PATCH `/monitoreo/{subgrupo}/presencia`.

## Reglas de negocio

- Estados: `sin_confirmar`, `asistio`, `no_asistio`, `falto`.
- Se guarda por subgrupo, fecha y alumno o participante pendiente, nunca ambos destinos.
- `sin_confirmar` elimina la fila de hoy.
- Solo miembros del subgrupo durante viaje en curso.
- Presencia diaria y ausencia de todo el viaje son datos diferentes.
- Escaneo procesado de pulsera de alumno puede marcar asistencia; maleta y envío grupal no confirman presencia física.
- Comunicaciones: notificaciones de hoy del subgrupo con contexto `trazabilidad` o `ficha-publica-nfc`. No reúne todos los canales.
- Estado de envío no certifica lectura ni ubicación física en el bus.
- Salud respeta `grupos.ver_fichas`; pendientes sin familia no tienen fichas ni contactos del hijo.

## Archivos importantes

`app/Http/Controllers/MonitoreoController.php`, `app/Services/MonitoreoBusService.php`, `app/Models/PresenciaViaje.php`, `app/Models/User.php`, `resources/js/Pages/Monitoreo/Index.jsx`, `resources/js/Pages/Monitoreo/Show.jsx`, `tests/Feature/MonitoreoViajeTest.php`.

## Tablas relacionadas

`presencias_viaje`, `inscripciones`, `participantes`, `notificaciones`, `hijos`, `subgrupos`, `grupos`, `salud_fichas`, `nutricion_fichas`, `pulseras_nfc`, `equipajes`.

## Decisiones técnicas

Presencia y aviso familiar son independientes. Integrar inscritos y pendientes permite contar la operación sin depender de que el padre termine su registro.

## Posibles errores

403 por alcance, viaje fuera de fechas, alumno de otro subgrupo o aviso sin `subgrupo_id` que no aparece en el panel.

## Relación con otros módulos

[Modos NFC](modos-nfc.md), [trazabilidad](trazabilidad.md), [asignación](asignar-alumnos.md).
