# Ubicación del alumno

## Objetivo

Durante las fechas del viaje, el padre abre **Ver mapa** en el inicio y ve la última posición conocida de su hijo. Esa posición sale del parte que envió el coordinador, no del celular del alumno.

---

## Descripción general

Hay tres sitios donde vive una coordenada. No son lo mismo:

| Fuente | Qué guarda | Quién la escribe | Qué ve el padre |
| --- | --- | --- | --- |
| `trazabilidad` | Mensaje del parte + GPS del coordinador, una fila por hijo | Trazabilidad y, en el mismo formato, la ficha NFC | **Esta es la del modal.** Se usa la última fila que tenga latitud y longitud. |
| Redis `location:hijo:{id}` | Última posición de la app móvil, 10 minutos | `POST` de geolocalización de la API | Solo si todavía no hubo un parte con coordenadas. |
| `geolocalizacion` (MySQL) | Historial que el job de las 03:00 copia desde Redis | `MigrateGeolocalizacionToDatabase` | No alimenta el modal. Sirve al historial y a las estadísticas. |

El mapa de la intranet lo dibuja `InteractiveMap` (Mapbox GL). `MapboxMap.jsx` está deshabilitado y no se usa.

El WhatsApp del parte lleva otro enlace: `subgrupos.url_mapa`, el seguimiento que pega el coordinador. Ese link no es el modal de la intranet. El detalle del envío está en [trazabilidad.md](./trazabilidad.md).

---

## Flujo del módulo

### Lo que hace el padre

```
Inicio (Welcome.jsx), hijo seleccionado
  ↓
Tarjeta Ubicación → Ver mapa
  ↓
¿Hoy está entre fecha_inicio y fecha_fin del grupo?
  ├─ No → modal “Fuera del período de viaje” con las fechas. No consulta GPS.
  └─ Sí → LocationModal
        ↓
        GET /hijo-location/{hijo}/last
        ↓
        HijoLocationController@getLastLocation
        ↓
        1. Última trazabilidad del hijo con latitud y longitud
        2. Si no hay: Redis location:hijo:{id}
        3. Si tampoco: 200 con location = null
        ↓
        Si hay coordenadas: Mapbox reverse geocode → dirección
        ↓
        InteractiveMap centra el marcador
```

La consulta no corre al entrar al inicio. Solo al abrir el modal, para no cargar Mapbox en cada visita.

Sin coordenadas el modal muestra **Ubicación aún no registrada** y **Se mostrará tras el primer envío**. El botón **Actualizar** vuelve a pedir `/last`. Un 404 o un 500 de esta ruta se tratan igual que “aún no hay”: no se le muestra un error al padre.

### De dónde sale el punto del mapa

```
Coordinador en Trazabilidad
  ↓
Elige subgrupo con viaje en curso, mensaje, enlace del mapa y confirma su GPS
  ↓
POST /trazabilidad/mensaje/{subgrupo}
  ↓
Trazabilidad::create por cada hijo
  (paquete_id, grupo_id, subgrupo_id, hijo_id, descripcion, latitud, longitud)
  ↓
SendTrazabilidadWhatsAppJob → WhatsApp al padre y a emergencias con opt-in
  ↓
Esa latitud y longitud son las que lee Ver mapa
```

El mismo GPS puede quedar registrado cuando un administrador, un TC o un doctor envía el parte desde la ficha NFC (`POST /ficha/{token}/whatsapp`). Ver [pulseraNFC.md](./pulseraNFC.md).

### App móvil e historial (no es el modal)

```
App móvil
  ↓
POST /api/v1/endpoint/geolocalizacion
  ↓
GeolocalizacionRedisService::storeLocation
  clave location:hijo:{id}, TTL 600 segundos
  ↓
Job diario 03:00 America/Lima
  ↓
MigrateGeolocalizacionToDatabase → tabla geolocalizacion
```

Esa posición de Redis solo aparece en **Ver mapa** mientras no exista todavía un parte con coordenadas. En cuanto hay una fila de `trazabilidad` con latitud y longitud, el modal deja de mirar Redis.

---

## Qué muestra el modal

Dentro de las fechas del viaje y con coordenadas:

- título “Ubicación de {primer nombre del hijo}”;
- mapa Mapbox a zoom 15, marcador rojo;
- dirección obtenida por geocodificación inversa (`/api/mapbox/reverse-geocode`);
- hora local de `location.timestamp`.

Sin coordenadas, el recuadro gris con el texto de arriba. Fuera de fechas, el aviso ámbar lista `grupo.nombre`, `fecha_inicio` y `fecha_fin` de cada inscripción.

La comparación de fechas es por día local: el inicio a las 00:00 y el fin hasta las 23:59:59. Si el grupo no tiene ambas fechas, el modal trata el viaje como cerrado.

El centro por defecto, cuando aún no hay punto, es Bogotá (`4.6097, -74.0817`). En la práctica ese centro no se dibuja: sin coordenadas no se monta el mapa.

---

## Permisos

`getLastLocation` usa `User::canManageHijoEquipaje`, el mismo criterio que el equipaje:

- el padre del hijo, o
- el TC de un subgrupo donde ese hijo está inscrito.

Historial (`/history`) y estadísticas (`/stats`) son más estrictos: solo si `hijos.user_id` es el usuario logueado. Un TC ve la última posición y no el historial.

`POST .../simulate` exige `is_admin` y, además, que el hijo sea de esa misma cuenta. No es la vía con la que el padre consulta el mapa.

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `resources/js/Pages/Welcome.jsx` | Tarjeta Ubicación y la petición al abrir el modal |
| `resources/js/Components/LocationModal.jsx` | Fechas del viaje, mapa, dirección y botón Actualizar |
| `resources/js/Components/InteractiveMap.jsx` | Mapa Mapbox GL (zoom, pantalla completa, marcador) |
| `resources/js/Components/MapboxMap.jsx` | Deshabilitado. No usar |
| `resources/js/utils/locationHelpers.js` | Lee `/last` y convierte “sin GPS” en estado vacío |
| `resources/js/services/mapboxService.js` | Geocodificación inversa para el texto de la dirección |
| `app/Http/Controllers/HijoLocationController.php` | Última posición, historial, estadísticas y simulación |
| `app/Http/Controllers/TrazabilidadController.php` | Escribe la coordenada que el modal prefiere |
| `app/Services/GeolocalizacionRedisService.php` | Última posición temporal, 10 minutos |
| `app/Jobs/MigrateGeolocalizacionToDatabase.php` | Pasa Redis a MySQL a las 03:00 |
| `app/Models/Trazabilidad.php` | Parte con `latitud` y `longitud` |
| `app/Models/Geolocalizacion.php` | Historial persistido |

---

## Tablas relacionadas

- `trazabilidad` — fuente del modal: última fila del hijo con coordenadas.
- `geolocalizacion` — historial de la app móvil, después del job nocturno.
- `hijos` — de quién es la posición.
- `inscripciones` / `grupos` — `fecha_inicio` y `fecha_fin` deciden si el modal consulta.
- `subgrupos` — `url_mapa` es el enlace que viaja en el WhatsApp, no el mapa de la intranet.
- Redis `location:hijo:{id}` — no es tabla. Vive 10 minutos.

---

## Rutas

Sesión web (`auth` + `nocache`). El modal usa la primera.

| Método | Ruta | Nombre | Uso |
| --- | --- | --- | --- |
| GET | `/hijo-location/{hijo}/last` | `web.hijo.location.last` | Modal del padre |
| GET | `/hijo-location/{hijo}/history` | `web.hijo.location.history` | Historial MySQL. Solo el padre del hijo |
| GET | `/hijo-location/{hijo}/stats` | `web.hijo.location.stats` | Conteos del historial. Solo el padre del hijo |
| POST | `/hijo-location/{hijo}/simulate` | `web.hijo.location.simulate` | Prueba. Admin y dueño del hijo |
| GET | `/api/hijo-location/{hijo}/last` | `hijo.location.last` | La misma acción, prefijo interno |
| POST | `/api/mapbox/reverse-geocode` | `mapbox.reverse-geocode` | Dirección a partir del punto |

API móvil (`/api/v1/endpoint`, declarada con `auth:sanctum`):

| Método | Ruta | Uso |
| --- | --- | --- |
| POST | `/geolocalizacion` | Publica latitud, longitud y paquete. Cae en Redis |
| GET | `/geolocalizacion/hijo/location` | Última posición por la API |
| GET | `/geolocalizacion/hijo/history` | Historial |
| GET | `/hijo-location/{hijo}/last` | Misma lectura que la web |

---

## Reglas de negocio

1. **Ver mapa** solo consulta dentro de `fecha_inicio` … `fecha_fin` del grupo de la inscripción.
2. La coordenada que se dibuja es la de la última `trazabilidad` del hijo que tenga latitud y longitud.
3. Redis entra únicamente si esa fila todavía no existe.
4. Sin parte y sin Redis la respuesta es `200` y `location: null`. No es un error.
5. El padre no publica su propia ubicación desde esta pantalla.
6. El enlace de WhatsApp (`url_mapa` del subgrupo) y el pin del modal son dos cosas: el primero lo pega el coordinador; el segundo son el GPS que confirmó al enviar el parte.
7. Padre y TC del subgrupo pueden pedir `/last`. Historial y estadísticas quedan en el padre de la cuenta.

---

## Decisiones técnicas

**Fecha:** Octubre 2026

### El parte manda sobre el GPS del celular

**Por qué:** Lo que la familia debe ver es el punto que el coordinador confirmó al avisar (“ya salimos”, “llegamos al hotel”), no un ping suelto del teléfono. `getLastLocation` lee `trazabilidad` primero. El comentario del controller lo deja explícito: Redis solo cubre el hueco anterior al primer envío.

**Alternativa descartada:** Mostrar siempre la clave de Redis. Caduca a los 10 minutos y no coincide con el mensaje que acaba de llegar por WhatsApp.

### Vacío en 200, no en 404

**Por qué:** Antes de la salida, un 404 o un 500 se veía en el modal como fallo. Para el padre, “todavía no enviaron el primer parte” es un estado normal. `readLastLocationResponse` y `emptyLocationResponse` lo tratan así.

### No cargar el mapa al entrar al inicio

**Por qué:** Mapbox pesa. `Welcome.jsx` pide `/last` solo cuando `showLocationModal` pasa a verdadero.

### `MapboxMap` quedó fuera

**Por qué:** Fallaba con `forwardRef` y dependencias pesadas. El mapa que se usa es `InteractiveMap`.

---

## Posibles errores

| Síntoma | Causa probable |
| --- | --- |
| “Fuera del período de viaje” | Hoy no está entre `fecha_inicio` y `fecha_fin`, o el grupo no tiene esas fechas. |
| “Ubicación aún no registrada” | No hay parte con coordenadas y Redis no tiene `location:hijo:{id}` (nunca se publicó, o ya pasaron 10 minutos). |
| “Dirección no disponible” | El punto sí está; falló la geocodificación inversa de Mapbox. El marcador igual se dibuja. |
| “Error al cargar el mapa” | Token de Mapbox inválido o sin red hacia `api.mapbox.com`. Variable `MAPBOX_ACCESS_TOKEN`. |
| 403 en `/last` | Quien consulta no es el padre ni el TC del subgrupo. |
| El WhatsApp muestra un mapa y la intranet otro | El mensaje usa `subgrupos.url_mapa`. El modal usa la latitud y longitud guardadas en `trazabilidad`. |
| El pin no se mueve aunque la app móvil acaba de publicar | Ya existe un parte con coordenadas. Redis no pisa esa fila. |

---

## Futuras mejoras

- Unificar historial y `/last` para que el TC vea lo mismo que el padre.
- Mostrar en el modal el texto del parte (`trazabilidad.descripcion`), no solo el pin y la dirección.
- Aclarar en la pantalla si el punto es del último parte o del respaldo de Redis.
