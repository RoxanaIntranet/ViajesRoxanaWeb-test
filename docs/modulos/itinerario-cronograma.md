# Itinerario y cronograma del grupo

## Resumen

Preparar mensajes por día y hora del viaje para reutilizarlos en los canales de comunicación.

El itinerario contiene mensajes familiares y títulos del recorrido; el cronograma contiene mensajes directos para alumnos. Pertenecen al grupo y se comparten entre subgrupos.

## Acceso

- GET/POST `/grupos/{grupo}/itinerario`; PUT/DELETE `/grupos/{grupo}/itinerario/{grupoItinerario}`.
- GET/POST `/grupos/{grupo}/cronograma`; PUT/DELETE `/grupos/{grupo}/cronograma/{grupoCronograma}`.
- Requieren administrador autenticado (`auth`, `admin`, `nocache`).

## Flujo

1. En el menú del grupo, abre **Itinerario** para familias o **Cronograma** para alumnos. En un viaje de un día se usa la fecha de inicio; en un viaje de varios días se muestran acordeones por fecha del viaje.
2. Escribe el mensaje y la hora. Al agregar, la hora debe ser posterior a la última del día. Al editar, debe respetar los avisos vecinos sin mover el resto. Ambos validan que el elemento pertenezca al grupo y que la fecha esté dentro del viaje.
3. En itinerario, define el título (si falta, se deriva del mensaje), la visibilidad (`child`, `luggage`, `internal`) y si se usa la plantilla de seguimiento (`usar_plantilla`). El recorrido usa el título y el WhatsApp usa el cuerpo. El cronograma guarda fecha, hora y mensaje, sin visibilidad ni plantilla.
4. Selecciona el aviso desde su canal. Modos NFC activa un elemento del itinerario por subgrupo; el cronograma se reutiliza en Mensajes a alumnos y no controla escaneos.

## Referencias y pruebas

- [Itinerario: controlador](../../app/Http/Controllers/GrupoItinerarioController.php), [modelo](../../app/Models/GrupoItinerario.php), [pantalla](../../resources/js/Pages/Grupos/Itinerario.jsx) y [pruebas](../../tests/Feature/GrupoItinerarioTest.php).
- [Cronograma: controlador](../../app/Http/Controllers/GrupoCronogramaController.php), [modelo](../../app/Models/GrupoCronograma.php), [pantalla](../../resources/js/Pages/Grupos/Cronograma.jsx) y [pruebas](../../tests/Feature/GrupoCronogramaTest.php).
- Las pruebas incluyen fechas de uno y varios días, edición sin desplazar otros avisos y validación del orden. [Rutas](../../routes/web.php).

Tablas: `grupo_itinerarios`, `grupo_cronogramas` y `grupos`. El itinerario también interviene en `nfc_avisos_subgrupo` y `nfc_mode_scans`.

## Límites

Guardar no encola ni programa el WhatsApp a esa hora. Para envío por temporizador se configura [Avisos programados](avisos-programados.md) por separado. Sin fechas confirmadas no se pueden preparar avisos para el viaje.

## Relación con otros módulos

[Modos NFC](modos-nfc.md), [trazabilidad](trazabilidad.md), [mensajes a alumnos](mensajes-alumnos.md), [avisos programados](avisos-programados.md).
