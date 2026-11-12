# Grabador NFC individual y por lote

## Objetivo

Escribir en el chip físico la URL de una ficha creada en el inventario.

## Descripción general

El grabador vive en `/Fichas-nfc`. Usa `window.NDEFReader` y escribe un registro NDEF tipo `url`. La grabación individual usa la ficha seleccionada; el lote recorre fichas asignadas de alumno y maleta que cumplen los filtros, sin limitarse a la página visible.

## Flujo del módulo

1. Crear/asignar fichas y revisar filtros.
2. Grabar una ficha o iniciar el lote.
3. Autorizar NFC y acercar la tarjeta.
4. Tras escribir, el lote reproduce un tono y avanza después de un segundo: retirar la tarjeta y acercar la siguiente.
5. Ante error, reintentar. **Detener grabación** aborta la operación pendiente y vacía la cola de la interfaz.

## Reglas de negocio

- Usa `url_publica` del backend, derivada de `APP_URL` y el tipo de ficha.
- Alta masiva crea registros; asignación vincula destinos; grabación escribe hardware.
- La interfaz comprueba `NDEFReader`. Sin compatibilidad ofrece usar la URL con una aplicación externa.
- No guarda historial persistente de grabaciones ni reanuda automáticamente tras cerrar o recargar.
- Cambiar `APP_URL` no reescribe chips existentes. El enlace debe funcionar desde el lector.

## Archivos importantes

`resources/js/Pages/PulseraNfc/Index.jsx` (escritura, cancelación y reintento), `app/Http/Controllers/PulseraNfcController.php` (`writerQueue`), `app/Models/PulseraNfc.php` (`url_publica`).

## Tablas relacionadas

`pulseras_nfc`, `hijos`, `participantes`, `equipajes`, `inscripciones`. La escritura no crea una tabla o endpoint de grabación.

## Decisiones técnicas

Grabación, copia y exportación reutilizan la URL del backend.

## Posibles errores

API NFC no disponible, permiso denegado, cancelación, URL ausente o chip no escribible. Un lote sin coincidencias muestra que no hay fichas asignadas para los filtros. La escritura real requiere comprobación con hardware.

## Relación con otros módulos

[Inventario](pulseraNFC.md), [asignación](asignar-alumnos.md), [modos NFC](modos-nfc.md). Grabar un chip no activa un mensaje del itinerario.
