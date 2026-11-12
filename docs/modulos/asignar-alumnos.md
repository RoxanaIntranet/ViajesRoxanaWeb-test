# Asignar alumnos

## Objetivo

Asignar subgrupo, pulsera de alumno y una etiqueta de maleta desde el padrón, incluso antes de que exista vínculo familiar.

## Descripción general

La asignación está integrada en Fichas NFC. GET `/check-in?search=...` redirige a `/Fichas-nfc?assign=1&assign_search=...`. `CheckIn/Index.jsx` permanece en el repositorio, pero ya no es la vista servida por ese GET.

El inventario busca por documento o nombre en `participantes`, excluye cancelados y devuelve hasta 20 coincidencias. No incluye hijos que carezcan de fila en el padrón.

## Flujo del módulo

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
- La etiqueta corresponde a bodega de 23 kg; cabina no participa en NFC.
- Para el pendiente se asigna la etiqueta sin exigir ficha de equipaje.
- Para vinculado puede elegirse una bodega de ese hijo sin otra etiqueta.
- La pulsera de alumno puede mantenerse o reemplazarse; reemplazar libera la anterior.
- No se envía WhatsApp al guardar la asignación.
- Las acciones usan transacciones/bloqueos para revalidar disponibilidad.

## Rutas

GET `/check-in` redirige al inventario; PATCH `/check-in/{participante}` guarda. Ambas bajo `auth`, `admin`, `nocache`.

## Archivos importantes

`app/Http/Controllers/CheckInController.php`, `app/Http/Controllers/PulseraNfcController.php` (`getCheckInData`), `app/Actions/AssignSubgrupo.php`, `app/Actions/AssignPulseraAlumno.php`, `app/Actions/AssignPulseraMaleta.php`, `app/Actions/VincularPreinscripcion.php`, `resources/js/Pages/PulseraNfc/Index.jsx`, `resources/js/Components/PulseraTypeahead.jsx`.

## Tablas relacionadas

`participantes`, `inscripciones`, `hijos`, `pulseras_nfc`, `equipajes`, `grupos`, `subgrupos`.

## Decisiones técnicas

El padrón permite preparar la operación antes del registro familiar; integrar asignación e inventario reduce navegación y mantiene las reglas en acciones compartidas.

## Posibles errores

Alumno fuera del padrón/cancelado, subgrupo incompatible o lleno, pulsera ocupada, segunda etiqueta de maleta, bodega de otro alumno o vinculación sin hijo/inscripción.

## Relación con otros módulos

[Importación masiva](importacion-alumnos.md), [subgrupos](subgrupos.md), [inventario NFC](pulseraNFC.md), [grabador](grabador-nfc.md).
