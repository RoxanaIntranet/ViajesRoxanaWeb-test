# Grabador NFC individual y por lote

## Resumen

Escribir en el chip físico la URL de una ficha creada en el inventario.

## Acceso

Inventario de administración (`GET /Fichas-nfc`, sesión y middleware `admin`). Usa `window.NDEFReader` para escribir un registro NDEF tipo `url`. Hace falta un navegador con Web NFC, un contexto seguro (normalmente HTTPS), permiso del navegador y un chip NDEF escribible.

## Flujo

1. Crear/asignar fichas y revisar filtros.
2. Grabar la ficha seleccionada o iniciar el lote de fichas asignadas con destino válido. El lote recorre alumno y maleta según los filtros, sin limitarse a la página visible.
3. Autorizar NFC y acercar la tarjeta.
4. Tras escribir, el lote reproduce un tono y avanza después de un segundo: retirar la tarjeta y acercar la siguiente.
5. Ante error, reintentar. **Detener grabación** aborta la operación pendiente y vacía la cola de la interfaz.

## Configuración y límites

- Usa `url_publica` del backend, derivada de `APP_URL` y el tipo de ficha.
- Alta masiva crea registros; asignación vincula destinos; grabación escribe hardware.
- La interfaz comprueba `NDEFReader`. Si no está disponible, ofrece copiar la URL para una aplicación externa; en el lote usa la primera URL como alternativa.
- No guarda historial persistente de grabaciones ni reanuda automáticamente tras cerrar o recargar.
- Cambiar `APP_URL` no reescribe chips existentes. Al terminar, leer una tarjeta de cada tipo y verificar destino y dominio desde otro teléfono. Evitar difundir URLs de fichas en capturas o archivos de prueba: son enlaces públicos.

## Referencias y pruebas

- [Inventario React](../../resources/js/Pages/PulseraNfc/Index.jsx) (escritura, cancelación y reintento), [controlador](../../app/Http/Controllers/PulseraNfcController.php) (`writerQueue`) y [modelo](../../app/Models/PulseraNfc.php) (`url_publica`, compartida por escritura, copia y Excel). Escribir no llama a un endpoint de grabación ni modifica `pulseras_nfc`.
- [FichaPublicaEquipajeNfcTest](../../tests/Feature/FichaPublicaEquipajeNfcTest.php) comprueba que la cola de escritura incluye alumnos y maletas; [NfcModeTest](../../tests/Feature/NfcModeTest.php) comprueba el dominio de aplicación. Ninguna prueba acredita permisos ni escritura física.

## Relación con otros módulos

[Inventario](pulseraNFC.md), [asignación](asignar-alumnos.md), [modos NFC](modos-nfc.md). Grabar un chip no activa un mensaje del itinerario.
