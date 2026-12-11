# Mensajería masiva a teléfonos

## Resumen

Enviar texto a números escritos manualmente o seleccionados a partir de inscritos en grupos activos.

## Acceso

Solo administrador (`auth`, `admin`, `nocache`). **Mensajería** abre GET `/send-message/bulk`. POST `/send-message/bulk/users-by-groups` obtiene la lista y POST `/send-message/bulk/send` envía el texto.

## Flujo

Escribe teléfonos separados por comas o selecciona grupos activos de la lista para cargar teléfonos de **usuarios con inscripciones**. Revisa números y texto antes de enviar. El resultado indica éxitos y fallos por número; no se trata de una confirmación de lectura.

## Reglas de negocio

- `phones` obligatorio como texto; `message` obligatorio hasta 1000 caracteres.
- Elimina caracteres no numéricos; rechaza menos de nueve dígitos.
- La consulta por grupos deduplica teléfonos; el POST de lista manual no aplica deduplicación explícita.
- La pantalla ofrece grupos activos, pero la consulta de teléfonos valida que los grupos existan, no su estado. El envío usa la lista final de teléfonos, no vuelve a consultar las inscripciones.
- Ejecuta dentro de la petición con pausa de un segundo por número válido. No usa la cola de Modos NFC o Avisos programados.
- No importa Excel ni carga plazas del padrón.

## Referencias y pruebas

[Rutas](../../routes/web.php), [controlador](../../app/Http/Controllers/SendMessageController.php), [servicio WhatsApp](../../app/Services/WhatsAppService.php) y [formulario de mensajería](../../resources/js/Pages/sendmessage/BulkMessage.jsx). No se encontró una prueba dedicada a estas rutas; las pruebas de Mensajes a alumnos corresponden a otro envío.

`users`, `inscripciones`, `grupos`. El controlador devuelve resultados en la respuesta, sin historial propio de campaña.

## Límites

Es independiente de contactos de emergencia y del cronograma. Un número inválido, un fallo del proveedor o el tiempo máximo de la petición pueden dejar envíos sin completar. No reenvíes toda la lista tras un fallo parcial sin revisar los resultados: se podrían repetir los exitosos.

## Relación con otros módulos

[Importación](importacion-alumnos.md), [avisos programados](avisos-programados.md), [mensajes a alumnos](mensajes-alumnos.md).
