# Mis viajes y documentos

## Resumen

Mostrar los viajes del estudiante seleccionado y permitir a su familia descargar los documentos registrados del grupo.

## Acceso

- Las rutas usan `auth` y `nocache`; el acceso a un grupo se comprueba por inscripción de un hijo de la cuenta, no por el nombre del grupo ni por conocer el enlace.
- GET `/mis-viajes`: listado.
- GET `/mis-viajes/{grupo}`: comprueba acceso y redirige al listado; no carga una vista Show independiente.
- GET `/mis-viajes/{grupo}/documentos/{documento}/descargar`: descarga autenticada.

## Flujo

1. Selecciona al estudiante en el panel familiar y abre **Mis viajes** (`?hijo=…`). Si el hijo solicitado no pertenece a la cuenta, se selecciona el primero disponible. Sin hijos, el listado queda vacío.
2. El servidor carga los grupos activos de ese estudiante, por fecha de inicio, y calcula el estado por calendario. La pantalla muestra el destino y las fechas del viaje elegido y, si hay varios, ofrece un selector. Un viaje finalizado puede seguir disponible si el grupo está activo.
3. Consulta el **Itinerario** o descarga los PDF de **Documentos y avisos**. El servicio de seguimiento calcula hitos registrados y pendientes con visibilidad `child`; esta pantalla muestra solo los completados. No equivale al mapa en vivo.
4. El servidor comprueba la inscripción de cualquier hijo de la cuenta y que el grupo esté activo antes de descargar. Los PDF nuevos se sirven desde el disco privado `local`; los documentos antiguos con URL HTTP(S) que apunta a `.pdf` conservan la descarga a través del servidor.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [controlador familiar](../../app/Http/Controllers/MisViajesController.php), [pantalla](../../resources/js/Pages/MisViajes.jsx), [recorrido](../../app/Services/TripTrackingService.php) y [gestión de PDF del grupo](../../app/Http/Controllers/GrupoController.php).
- [Pruebas de Mis viajes](../../tests/Feature/MisViajesTest.php): estudiante elegido, recorrido, descarga privada, rechazo de grupos ajenos y redirección. [Pruebas de documentos de grupo](../../tests/Feature/GrupoDocumentosTest.php): carga de PDF, conservación y reemplazo.

Tablas: `hijos`, `inscripciones`, `grupos` (`documentos_links`), `paquetes`, `grupo_itinerarios` y `nfc_mode_scans`.

## Límites

No hay URL pública para los PDF privados ni descarga sin inscripción. La descarga devuelve 403 sin inscripción familiar, 404 por grupo inactivo o documento no disponible y 502 si falla el origen remoto. Aunque la pantalla reserva espacio para avisos, el listado actual envía PDF e hitos, no una colección de comunicados aparte.

## Relación con otros módulos

[Ubicación](ubicacion_alumno.md), [modos NFC](modos-nfc.md), [flujo familiar](../flujo-sistema.md#familia).
