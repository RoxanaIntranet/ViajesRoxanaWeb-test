# Mis viajes y documentos

## Objetivo

Mostrar los viajes del estudiante seleccionado y permitir a su familia descargar los documentos registrados del grupo.

## Descripción general y flujo

Familia → GET `/mis-viajes?hijo=...` → `MisViajesController@index` → hijos de la cuenta → inscripciones del seleccionado → grupos activos → `MisViajes.jsx`.

Si el hijo solicitado no pertenece a la cuenta se selecciona el primero disponible. El listado muestra paquete, destino, fechas, estado calculado (próximo, en curso o finalizado), documentos y recorrido.

## Rutas

- GET `/mis-viajes`: listado.
- GET `/mis-viajes/{grupo}`: comprueba acceso y redirige al listado; no carga una vista Show independiente.
- GET `/mis-viajes/{grupo}/documentos/{documento}/descargar`: descarga autenticada.

## Reglas de negocio

El acceso a documentos exige un hijo inscrito en el grupo y grupo activo. Los archivos nuevos se descargan desde el disco privado `local`; documentos antiguos con URL remota conservan descarga por HTTP. No aparecen archivos ficticios ni se debe confundir la descarga con una URL pública de storage.

## Archivos importantes

`app/Http/Controllers/MisViajesController.php`, `app/Http/Controllers/GrupoController.php`, `resources/js/Pages/MisViajes.jsx`, `app/Services/TripTrackingService.php`, `tests/Feature/MisViajesTest.php`, `tests/Feature/GrupoDocumentosTest.php`.

## Tablas relacionadas

`hijos`, `inscripciones`, `grupos` (incluye `documentos_links`), `paquetes`, `grupo_itinerarios`, `nfc_mode_scans`.

## Decisiones técnicas

La selección se basa en el hijo del panel familiar, y la descarga pasa por el servidor para comprobar la inscripción antes de entregar archivos privados.

## Posibles errores

403 sin inscripción familiar; 404 por grupo inactivo o documento inexistente; 502 si falla descarga del documento remoto.

## Relación con otros módulos

[Ubicación](ubicacion_alumno.md), [modos NFC](modos-nfc.md), [guía del padre](../flujo-padre.md).
