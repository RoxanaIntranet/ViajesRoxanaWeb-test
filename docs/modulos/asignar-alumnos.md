# Asignar alumnos

## Resumen

Asignar subgrupo, pulsera de alumno y una etiqueta de maleta desde el padrón, incluso antes de que exista vínculo familiar.

## Acceso

El administrador entra en **Fichas NFC → Asignar alumnos**. GET `/check-in?search=...` redirige a `/Fichas-nfc?assign=1&assign_search=...`; PATCH `/check-in/{participante}` guarda. Ambas rutas usan `auth`, `admin` y `nocache`. `CheckIn/Index.jsx` no es la vista servida por ese GET.

El inventario busca por documento o nombre en `participantes`, excluye cancelados y devuelve hasta 20 coincidencias. No incluye hijos que carezcan de fila en el padrón.

## Flujo

Admin → Fichas NFC → Asignar alumnos → buscar → elegir subgrupo y fichas → PATCH `/check-in/{participante}` → transacción con `AssignSubgrupo`, `AssignPulseraAlumno` y `AssignPulseraMaleta`.

| Participante | Subgrupo | Destino NFC |
| --- | --- | --- |
| Pendiente | `participantes.subgrupo_id` | `participante_id` |
| Vinculado | `inscripciones.subgrupo_id` y espejo del padrón | `hijo_id` |
| Cancelado | No asignable | No asignable |

Al vincular, la inscripción hereda el subgrupo y las pulseras pasan al hijo conservando token.

## Reglas de negocio

- Rutas para administrador autenticado.
- Subgrupo obligatorio, activo, del mismo grupo y con cupo. Cuenta inscritos más pendientes sin duplicar plazas vinculadas.
- Pulsera de alumno y etiqueta de maleta opcionales; deben ser chips distintos.
- Una pulsera de alumno y una etiqueta de maleta por alumno. No se pueden agregar varias etiquetas de maleta.
- La etiqueta se vincula a una ficha de **bodega**, sin condición de peso. El mensaje de validación aún menciona 23 kg, pero la regla comprueba `tip_maleta`, no `peso_kg`. Cabina no participa.
- Para el pendiente se asigna la etiqueta sin exigir ficha de equipaje.
- Para vinculado puede elegirse una bodega de ese hijo sin otra etiqueta.
- La pulsera de alumno puede mantenerse o reemplazarse; reemplazar libera la anterior.
- Omitir las fichas al guardar no las retira. La etiqueta de maleta no se reemplaza en esta operación: primero hay que liberarla en el inventario.
- No se envía WhatsApp al guardar la asignación.
- Las acciones usan transacciones/bloqueos para revalidar disponibilidad.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [guardado del check-in](../../app/Http/Controllers/CheckInController.php), [búsqueda del padrón](../../app/Http/Controllers/PulseraNfcController.php) y [pantalla de inventario](../../resources/js/Pages/PulseraNfc/Index.jsx).
- Acciones: [subgrupo](../../app/Actions/AssignSubgrupo.php), [pulsera de alumno](../../app/Actions/AssignPulseraAlumno.php), [etiqueta de maleta](../../app/Actions/AssignPulseraMaleta.php) y [vinculación familiar](../../app/Actions/VincularPreinscripcion.php).
- [Pruebas de preasignación](../../tests/Feature/OperationalPreassignmentTest.php): cupo, rechazo de cancelados y fichas ajenas, reemplazo de pulsera y transferencia de NFC sin cambiar el token.

`participantes`, `inscripciones`, `hijos`, `pulseras_nfc`, `equipajes`, `grupos`, `subgrupos`.

## Límites

Alumno fuera del padrón/cancelado, subgrupo incompatible o lleno, pulsera ocupada, segunda etiqueta de maleta, bodega de otro alumno o vinculación sin hijo/inscripción.

## Relación con otros módulos

[Importación masiva](importacion-alumnos.md), [subgrupos](subgrupos.md), [inventario NFC](pulseraNFC.md), [grabador](grabador-nfc.md).
