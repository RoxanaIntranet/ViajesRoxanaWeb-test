# Módulo de mensajes a alumnos

## Resumen

Enviar un WhatsApp breve al celular propio de los alumnos de un subgrupo durante un viaje activo. Es un canal operativo distinto de Trazabilidad: no avisa a padres, no usa el itinerario y no registra ubicación GPS. Los textos preparados viven en el **cronograma del grupo**.

## Acceso

Solo administrador (`auth`, `admin`, `nocache`): GET `/mensajes-alumnos` lista subgrupos; GET `/mensajes-alumnos/{subgrupo}` abre el formulario; POST a esa misma ruta encola el envío. El subgrupo debe estar activo y la fecha de hoy incluida en las fechas del viaje; no se comprueba por separado `grupos.activo`.

## Flujo

1. En **Gestión de Grupos**, el menú del grupo abre **Cronograma** (debajo de Itinerario).
2. Ahí se cargan los avisos del viaje, un bloque por día, con hora y mensaje. La lista es del grupo: todos sus subgrupos la comparten.
3. Durante el viaje, el administrador entra a **Seguimiento → Mensajes a alumnos**.
4. Elige un subgrupo cuyo viaje está en curso hoy.
5. Elige un aviso del cronograma (por defecto el día de hoy) o escribe el mensaje. Puede insertar `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` o `{mapa}`, y retocar el texto antes de enviar.
6. Revisa qué alumnos tienen celular y confirma.
7. El POST encola un WhatsApp por número único. `queue:work` envía mediante json.pe y registra el resultado en `notificaciones`.

El mensaje se conserva tal como fue escrito; no se agrega la plantilla de seguimiento de padres. `{hijo}` usa el primer nombre. `{hora}` es la hora de Lima del envío, no la hora cargada en el cronograma. Si varios alumnos comparten celular, se envía una vez y se reúnen sus nombres.

La hora del cronograma solo ordena el día y arma la etiqueta del selector (`18:00 — En 5 minutos realizaremos la sesión de fotos`). El administrador confirma en el momento oportuno; el mensaje queda en cola, no programado para las 18:00.

## Límites

- Solo aparecen subgrupos activos cuyo grupo incluye la fecha de hoy.
- Los destinatarios salen de las inscripciones del subgrupo y se usa `hijos.celular`, no el número de la cuenta familiar ni el padrón pendiente.
- Los alumnos sin celular se muestran, pero no reciben el envío.
- Si ningún alumno tiene celular, no se encola nada.
- El límite es 1500 caracteres.
- El enlace solo se pide si el texto contiene `{mapa}`. Al guardarlo, se reutiliza `subgrupos.url_mapa`.
- No se crea una fila en `trazabilidad`: este canal no registra puntos del recorrido familiar.
- Los envíos se deduplican por teléfono normalizado.
- El cronograma se carga una vez por grupo. Un aviso nuevo debe ir después del último del día; al editar una hora, el resto del día no se recorre.
- Esos avisos no entran en `grupo_itinerarios`. Trazabilidad y la ficha NFC siguen leyendo solo el itinerario.

Un resultado de encolado no garantiza entrega. Si se comparte número, el conteo del envío representa teléfonos únicos, no necesariamente el total de alumnos.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [controlador](../../app/Http/Controllers/MensajeAlumnoController.php), [selección de subgrupo](../../resources/js/Pages/MensajesAlumnos/Index.jsx) y [formulario](../../resources/js/Pages/MensajesAlumnos/Mensaje.jsx).
- [Cronograma del grupo](itinerario-cronograma.md), [modelo](../../app/Models/GrupoCronograma.php), [formato del mensaje](../../app/Services/WhatsAppService.php) y [trabajo de cola](../../app/Jobs/SendTrazabilidadWhatsAppJob.php).
- [Pruebas del canal](../../tests/Feature/MensajeAlumnoTest.php): selección del cronograma, envío al celular del alumno, deduplicación, mapa y ausencia de registros de trazabilidad.
