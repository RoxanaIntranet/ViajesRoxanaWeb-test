# Monitoreo del viaje

## Resumen

Consultar por subgrupo presencia de hoy, comunicaciones familiares, alertas de salud, pulsera y equipaje, incluyendo plazas sin vinculación familiar.

## Acceso

`/monitoreo` lista subgrupos con viaje en curso. Administrador: operación general; TC: sus subgrupos; doctor: grupos asignados, según `User::puedeVerMonitoreo`. No es un panel público para padres acompañantes.

Las cuatro rutas web usan sesión. El controlador aplica el mismo alcance de rol y asignación a detalle, escritura y limpieza: el doctor asignado también puede modificar presencia. Fuera de viaje, el detalle no carga alumnos y las mutaciones se rechazan.

## Flujo

1. Abrir `GET /monitoreo` y seleccionar el bus en `GET /monitoreo/{subgrupo}`. Se combinan inscripciones, participantes pendientes, presencia y notificaciones del día.
2. `PATCH /monitoreo/{subgrupo}/presencia` marca una fila; `DELETE /monitoreo/{subgrupo}/presencia` limpia las marcas de hoy para ese bus. No elimina notificaciones ni cambia la ausencia de todo el viaje.
3. Revisar titular y contactos por separado. El servicio cruza el teléfono normalizado y el alumno, incluidos los hermanos cubiertos por una misma notificación; el dashboard no consulta el proveedor en vivo.

## Reglas de negocio

- Estados: `sin_confirmar`, `asistio`, `no_asistio`, `falto`.
- Se guarda por subgrupo, fecha y alumno o participante pendiente, nunca ambos destinos.
- `sin_confirmar` elimina la fila de hoy.
- Solo miembros del subgrupo durante viaje en curso.
- Presencia diaria y ausencia de todo el viaje son datos diferentes.
- El escaneo procesado **con aviso activo**, o el envío manual de WhatsApp desde la ficha de alumno, puede marcar asistencia. La etiqueta de maleta, los envíos grupales y las alarmas no la confirman.
- Comunicaciones: notificaciones de hoy con `subgrupo_id` y contexto `trazabilidad` o `ficha-publica-nfc` (incluye avisos programados que usan ese contexto). No reúne todos los canales.
- Estado de envío no certifica lectura ni ubicación física en el bus.
- Salud respeta `grupos.ver_fichas`; pendientes sin familia no tienen fichas ni contactos del hijo.

## Referencias y pruebas

- [Controlador](../../app/Http/Controllers/MonitoreoController.php), [servicio](../../app/Services/MonitoreoBusService.php), [presencia](../../app/Models/PresenciaViaje.php) y [política por rol y asignación](../../app/Models/User.php).
- [Listado](../../resources/js/Pages/Monitoreo/Index.jsx), [detalle](../../resources/js/Pages/Monitoreo/Show.jsx) y [MonitoreoViajeTest](../../tests/Feature/MonitoreoViajeTest.php): permisos, reinicio diario, hermanos, estados de cola y asistencia desde ficha.

## Tablas relacionadas

`presencias_viaje`, `inscripciones`, `participantes`, `notificaciones`, `hijos`, `subgrupos`, `grupos`, `salud_fichas`, `nutricion_fichas`, `pulseras_nfc`, `equipajes`.

## Límites

Un `403` indica falta de alcance. Viaje fuera de fechas o alumno de otro subgrupo impiden marcar. Una ausencia de todo el viaje puede mostrarse como `no_asistio` sin fila de presencia diaria. Un aviso sin `subgrupo_id` no aparece; `encolado`, `enviado` y `fallo` describen el procesamiento del aviso, no la presencia ni la lectura por la familia. `ver_fichas` controla el detalle clínico en este panel, no los permisos de la ficha pública NFC.

## Relación con otros módulos

[Modos NFC](modos-nfc.md), [trazabilidad](trazabilidad.md), [asignación](asignar-alumnos.md).
