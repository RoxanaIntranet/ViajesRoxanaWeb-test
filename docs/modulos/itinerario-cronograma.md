# Itinerario y cronograma del grupo

## Objetivo

Preparar mensajes por día y hora del viaje para reutilizarlos en los canales de comunicación.

## Descripción general y flujo

El itinerario contiene mensajes familiares y títulos del recorrido; el cronograma contiene mensajes directos para alumnos. Pertenecen al grupo y se comparten entre subgrupos.

Admin → grupo → itinerario/cronograma → día → agregar/editar → guardar → seleccionar en el canal correspondiente. Guardar no programa un envío automático por hora.

## Pantallas y rutas

- GET/POST `/grupos/{grupo}/itinerario`; PUT/DELETE `/grupos/{grupo}/itinerario/{grupoItinerario}`.
- GET/POST `/grupos/{grupo}/cronograma`; PUT/DELETE `/grupos/{grupo}/cronograma/{grupoCronograma}`.
- Requieren administrador autenticado.

## Reglas de negocio

- Fecha dentro del viaje y elemento del grupo indicado.
- Los controladores normalizan hora y validan el orden temporal al crear/editar.
- Itinerario añade `titulo` y `visibility`: `child`, `luggage`, `internal`. Sin título deriva uno del mensaje.
- Recorrido usa título; WhatsApp usa texto completo.
- Modos NFC activa un elemento del itinerario por subgrupo; cronograma no controla escaneo.
- Envíos por temporizador pertenecen a Avisos programados.

## Archivos importantes

`app/Http/Controllers/GrupoItinerarioController.php`, `app/Http/Controllers/GrupoCronogramaController.php`, `app/Models/GrupoItinerario.php`, `app/Models/GrupoCronograma.php`, `resources/js/Pages/Grupos/Itinerario.jsx`, `resources/js/Pages/Grupos/Cronograma.jsx`.

## Tablas relacionadas

`grupo_itinerarios`, `grupo_cronogramas`, `grupos`; itinerario también interviene en `nfc_avisos_subgrupo` y `nfc_mode_scans`.

## Decisiones técnicas

Separar textos familiares y de alumnos permite reutilizar preparación del grupo sin copiar mensajes por bus.

## Posibles errores

Fechas sin confirmar o fuera del viaje, hora incompatible con el orden, texto inválido o elemento de otro grupo.

## Relación con otros módulos

[Modos NFC](modos-nfc.md), [trazabilidad](trazabilidad.md), [mensajes a alumnos](mensajes-alumnos.md), [avisos programados](avisos-programados.md).
