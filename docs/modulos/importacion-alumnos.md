# Importación masiva y padrón de alumnos

## Objetivo

Cargar plazas del colegio mediante Excel/CSV y preparar asignaciones antes de la vinculación familiar.

## Descripción general y flujo

Admin → participantes del grupo → **Importar Excel/CSV** → POST `/importar-alumnos` con `archivo` y `grupo_id` → `ImportController` → `AlumnosImport` → `participantes`. No crea cuentas de padres ni fichas médicas.

## Formato del archivo

Se aceptan `xlsx`, `xls`, `csv` con encabezados:

| Encabezado | Regla |
| --- | --- |
| `doc_numero` | Obligatorio; clave junto con grupo. Conservar ceros iniciales como texto |
| `nombres` | Obligatorio |
| `doc_tipo` | Predeterminado DNI |
| `fecha_nacimiento` | Fecha Excel o texto interpretable; inválida queda nula |
| `grado`, `seccion`, `genero`, `pasaporte` | Opcionales; género se convierte a minúsculas |

Filas sin documento y sin nombres se ignoran. Si falta uno, se informa número de fila mediante error agregado. No hay vista previa ni archivo de errores generado por el importador.

## Reglas de negocio

- Solo administrador; grupo existente determina el paquete.
- `updateOrCreate` identifica por grupo y documento. Reimportar actualiza datos y escribe `estado = pendiente`; no garantiza conservar el estado vinculado.
- Se ejecuta en la petición, con límite de 300 segundos, no en un job.
- La clase procesa filas antes de lanzar errores agregados y no implementa una transacción global propia. La atomicidad depende también de la configuración transaccional de Laravel Excel.

### Operaciones masivas relacionadas

POST `/grupos/{grupo}/participantes/auto-asignar-pulseras` toma participantes sin relación de pulsera y asigna, por ID, fichas de alumno disponibles sin destino. Requiere stock para todos; no asigna parcialmente. No graba hardware ni asigna etiquetas de maleta. La consulta actual no filtra explícitamente por estado del participante.

DELETE `/grupos/{grupo}/participantes` elimina el padrón solo si ninguno está vinculado y ejecuta los eventos que liberan pulseras.

## Archivos importantes

`app/Http/Controllers/ImportController.php`, `app/Imports/AlumnosImport.php`, `app/Http/Controllers/ParticipanteController.php`, `app/Models/Participante.php`, `resources/js/Pages/Grupos/Participantes/Index.jsx`.

## Tablas relacionadas

`participantes`, `grupos`, `paquetes`, `pulseras_nfc`; después de vincular, `hijos` e `inscripciones`.

## Decisiones técnicas

El padrón existe antes de la cuenta familiar. Documento y grupo permiten actualizar una plaza sin crear otra para ese documento y viaje.

## Posibles errores

Formato/encabezados incorrectos, grupo inexistente, documento/nombre faltante, stock NFC insuficiente o borrado masivo con vinculados.

## Relación con otros módulos

[Asignación](asignar-alumnos.md), [subgrupos](subgrupos.md), [grabador NFC](grabador-nfc.md), [registro](register.md).
