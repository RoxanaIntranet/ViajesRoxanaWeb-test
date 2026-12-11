# Importación masiva y padrón de alumnos

## Resumen

Cargar plazas del colegio mediante Excel/CSV y preparar asignaciones antes de la vinculación familiar.

## Acceso

Administrador (`auth`, `admin`, `nocache`). **Grupos → Participantes → Importar Excel/CSV** es la entrada contextual; también hay formularios en el dashboard administrativo y en Fichas NFC. Todos usan POST `/importar-alumnos` con `archivo` y `grupo_id`.

## Flujo

Selecciona el grupo, adjunta el archivo y revisa el resultado. El grupo determina el paquete; el importador escribe el padrón, no crea cuentas familiares, hijos, inscripciones ni fichas médicas.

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
- La clase procesa las filas válidas antes de lanzar los errores acumulados. No controla una transacción global propia; la reversión depende de la configuración efectiva de Laravel Excel.

### Operaciones masivas relacionadas

POST `/grupos/{grupo}/participantes/auto-asignar-pulseras` toma plazas sin relación `pulseraNfc` y asigna, por ID, fichas de alumno disponibles a `participante_id`. Requiere stock para todas; no asigna parcialmente. No graba hardware ni asigna etiquetas de maleta. A diferencia del check-in, no distingue estados ni redirige el destino a `hijo_id` para plazas vinculadas.

DELETE `/grupos/{grupo}/participantes` elimina el padrón solo si ninguno está vinculado y ejecuta los eventos que liberan pulseras.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [controlador de carga](../../app/Http/Controllers/ImportController.php), [lector de filas](../../app/Imports/AlumnosImport.php), [controlador del padrón](../../app/Http/Controllers/ParticipanteController.php) y [pantalla Participantes](../../resources/js/Pages/Grupos/Participantes/Index.jsx).
- [Pruebas de autoasignación](../../tests/Feature/ParticipanteAutoAsignacionPulserasTest.php): asignación con stock suficiente y rechazo sin cambios cuando no alcanza. [Pruebas de preasignación](../../tests/Feature/OperationalPreassignmentTest.php): transferencia al vincular y liberación al borrar una plaza pendiente. No se encontró una prueba dedicada al POST de Excel/CSV.

`participantes`, `grupos`, `paquetes`, `pulseras_nfc`; después de vincular, `hijos` e `inscripciones`.

## Límites

Confirma el grupo antes de importar y revisa el padrón si se informa un error. No reimportes una lista ya vinculada suponiendo que preservará el estado de cada plaza. La autoasignación y el borrado se ejecutan por separado y no forman parte de la importación.

## Relación con otros módulos

[Asignación](asignar-alumnos.md), [subgrupos](subgrupos.md), [grabador NFC](grabador-nfc.md), [registro](register.md).
