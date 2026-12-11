# Avisos programados

## Resumen

Programa un mensaje del itinerario para las familias de los subgrupos seleccionados. Es una acción de [Modos NFC](modos-nfc.md), no el antiguo módulo `/avisos-programados` ni un envío por intervalo en minutos. No activa el aviso que se dispara al abrir una ficha.

## Acceso

Solo administración, con sesión. Entrar a `/nfc-modes`, abrir un grupo en curso y elegir un mensaje; usar **Enviar a una hora, sin señal** → **Programar envío**. Las rutas de escritura son `POST /nfc-modes/grupo/{grupo}/programar` y `PATCH /nfc-modes/grupo/{grupo}/programar/{envio}/cancelar`. No hay edición de la alarma: cancelar mientras esté programada y crear otra.

## Flujo

1. Seleccionar mensaje, visibilidad, uno o más subgrupos del mismo grupo y alcance: todos los inscritos vinculados de esos subgrupos o solo quienes figuren como **Asistió** cuando se ejecute. Indicar fecha y hora futura de Perú (`America/Lima`, `YYYY-MM-DD HH:mm`).
2. Se guarda `nfc_envios_programados` con el ID del mensaje, destino, alcance y hora. No guarda una copia del texto: al procesar usa el itinerario vigente y las inscripciones de entonces. Se agenda `SendNfcEnvioProgramadoJob` con demora; el navegador puede cerrarse.
3. El job o `avisos:enviar-programados` reclaman la fila vencida bajo bloqueo de base de datos. Se usa el mismo servicio de «Enviar ahora», por alumno, sin forzar reenvío: respeta duplicados del día y exclusiones. Puede registrar puntos del recorrido y encola WhatsApp en contexto `ficha-publica-nfc`; no registra presencia por el solo hecho de programar o enviar.
4. Estados: `programado`, `procesando`, `enviado`, `cancelado` y `fallo`. `enviado` significa que terminó el procesamiento de la alarma. La tarjeta rotula el contador como «WhatsApp en cola», pero cuenta resultados por alumno e incluye registros sin destinatario o con fallo de encolado; no es el número de mensajes ni acredita entrega.

## Configuración y límites

- Usar cola asíncrona que soporte demora (p. ej., `database` o `redis`) y mantener `php artisan queue:work`. Con `sync` no se debe confiar en la espera. Configurar también `schedule:run` cada minuto: es el respaldo para filas vencidas aún `programado`; usa `withoutOverlapping(10)` y `onOneServer`.
- Con el worker detenido, los mensajes no salen aunque el scheduler procese la alarma y encole los WhatsApp. Si la ejecución se interrumpe tras reclamar la fila, el respaldo no rescata automáticamente un estado `procesando`.
- La cancelación comprueba el estado antes de actualizarlo, pero no usa el mismo bloqueo que el procesamiento: no asumir que cancelar al límite detiene un envío ya en marcha.

## Referencias y pruebas

- [Rutas web](../../routes/web.php), [pantalla](../../resources/js/Pages/NfcModes/Show.jsx), [controlador](../../app/Http/Controllers/NfcItinerarioController.php), [servicio](../../app/Services/NfcItinerarioAvisoService.php) y [modelo](../../app/Models/NfcEnvioProgramado.php).
- [Job demorado](../../app/Jobs/SendNfcEnvioProgramadoJob.php), [comando de respaldo](../../app/Console/Commands/SendScheduledNotices.php) y [calendario](../../routes/console.php).
- [NfcEnvioProgramadoTest](../../tests/Feature/NfcEnvioProgramadoTest.php): acceso admin, hora futura, job y comando sin duplicados, asistencia al disparar y cancelación. Ver [operación de la cola y del planificador](../operacion.md#procesos-periódicos).
