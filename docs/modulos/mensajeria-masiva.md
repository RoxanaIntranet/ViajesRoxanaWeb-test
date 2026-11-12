# Mensajería masiva a teléfonos

## Objetivo

Enviar texto a números escritos manualmente o seleccionados a partir de inscritos en grupos activos.

## Descripción general y flujo

Admin → mensajería masiva → grupos o teléfonos separados por comas → enviar → `SendMessageController` → `WhatsAppService::enviarMensajeTrazabilidad` → resultados por número y resumen de éxitos/fallos.

## Reglas de negocio

- `phones` obligatorio como texto; `message` obligatorio hasta 1000 caracteres.
- Elimina caracteres no numéricos; rechaza menos de nueve dígitos.
- La consulta por grupos deduplica teléfonos; el POST de lista manual no aplica deduplicación explícita.
- Ejecuta dentro de la petición con pausa de un segundo por número válido. No usa la cola de Modos NFC o Avisos programados.
- No importa Excel ni carga plazas del padrón.

## Archivos importantes

`app/Http/Controllers/SendMessageController.php`, `app/Services/WhatsAppService.php`, `resources/js/Pages/sendmessage/BulkMessage.jsx`, `routes/web.php` (rutas `send-message/bulk`).

## Tablas relacionadas

`users`, `inscripciones`, `grupos`. El controlador devuelve resultados en la respuesta, sin historial propio de campaña.

## Decisiones técnicas

Selecciona teléfonos de usuarios inscritos. Es independiente de contactos de emergencia y del cronograma de alumnos.

## Posibles errores

Teléfono inválido, fallo del proveedor o tiempo insuficiente de petición para listas grandes.

## Relación con otros módulos

[Importación](importacion-alumnos.md), [avisos programados](avisos-programados.md), [mensajes a alumnos](mensajes-alumnos.md).
