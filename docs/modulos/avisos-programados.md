# Avisos programados

## Objetivo

Preparar un WhatsApp para procesarlo después de un intervalo hacia familias de un grupo o subgrupo.

## Descripción general

En `/avisos-programados`, administrador o TC eligen destino, mensaje, mapa opcional y minutos. El administrador puede elegir grupo completo; el TC debe elegir subgrupo propio. Se listan hasta 100 avisos recientes.

## Flujo del módulo

```text
POST /avisos-programados → avisos_programados
  → scheduler cada minuto: avisos:enviar-programados
  → AvisoProgramadoService → SendTrazabilidadWhatsAppJob
  → worker → WhatsApp y notificaciones
PATCH /avisos-programados/{avisoProgramado}/cancelar → cancelar si sigue programado
```

## Reglas de negocio

- Espera entre 1 y 43200 minutos (30 días) desde creación.
- Mensaje obligatorio, límite de `WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO`; URL de mapa opcional hasta 500 caracteres.
- Solo se cancela en estado programado. Sin ruta de edición: cancelar y crear otro.
- Se agrupan inscripciones por padre y combinan nombres de sus hijos. La plantilla fija dice hija, hijo o hijo(a) según el género guardado; sin género, hijo(a).
- Reciben titular y un contacto adicional habilitado para notificaciones, priorizando `es_principal`; sin repetir teléfono dentro de la familia.
- Contexto `aviso-programado`: no crea punto NFC ni cambia el aviso activo.
- Requiere scheduler y worker con cola asíncrona. Encolado no acredita entrega.

## Archivos importantes

`app/Http/Controllers/AvisoProgramadoController.php`, `app/Services/AvisoProgramadoService.php`, `app/Console/Commands/SendScheduledNotices.php`, `app/Models/AvisoProgramado.php`, `resources/js/Pages/AvisosProgramados/Index.jsx`, `routes/console.php`.

## Tablas relacionadas

`avisos_programados`, `inscripciones`, `users`, `hijos`, `contactos_emergencia`, `notificaciones` y tablas de la cola configurada.

## Decisiones técnicas

La programación persiste y el comando periódico encola; el navegador no necesita quedar abierto. El calendario usa `America/Lima`, `withoutOverlapping` y `onOneServer`.

## Posibles errores

TC sin subgrupo propio, destino incompatible, cancelación tardía, scheduler/worker detenido o familia sin teléfonos.

## Relación con otros módulos

[Monitoreo](monitoreo.md), [trazabilidad](trazabilidad.md), [mensajería masiva](mensajeria-masiva.md).
