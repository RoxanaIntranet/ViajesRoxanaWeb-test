# Módulo de equipaje

## Objetivo

El padre registra cada maleta de su hijo (datos y tres fotos) para reconocerla si se pierde en el viaje. Al guardar, el sistema avisa por WhatsApp y, si no hay duda, une esa maleta con su etiqueta NFC.

---

## Descripción general

La pantalla real es una sola: `Equipaje/Index.jsx`. Crear, ver y editar del resource de Laravel redirigen a esa página. La edición ocurre en un modal.

Entran dos actores:

- **Padre** (`users.rol = 1`): solo las maletas de sus hijos.
- **Tour Coordinador** (`users.rol = 3`): los alumnos inscritos en subgrupos donde él es `tc_id`.

En el inicio, la tarjeta **Equipaje** abre `/equipaje?hijo={id}`. En un viaje de un solo día (`tipo_viaje` full day) esa tarjeta no se muestra.

No hay correo de equipaje. Los Blade de `resources/views/emails` cubren bienvenida, vinculación, fichas completas, código de acceso y restablecer contraseña. La maleta solo avisa por WhatsApp, en el mismo request. Si json.pe falla, la maleta igual queda guardada.

---

## Flujo del módulo

### Registro (padre o TC)

```
Inicio → tarjeta Equipaje
  ↓
GET /equipaje?hijo={id}          (el TC puede llevar también ?subgrupo={id})
  ↓
EquipajeController@index
  ↓
Equipaje/Index.jsx
  ↓
Elige tipo, color y toma 3 fotos (el navegador las comprime)
  ↓
POST /equipaje
  ↓
EquipajeController@store
  ↓
ImageStorageService guarda images, images1, images2
  ↓
Transacción: Equipaje::create + AssignPulseraMaleta::linkUniquePendingTag
  ↓
WhatsAppService::enviarNotificacionEquipaje al users.phone del padre
  ↓
Vuelve a /equipaje con “Equipaje agregado correctamente.”
```

Si el padre todavía no vinculó un hijo, la pantalla pide volver al inicio. No se puede crear una maleta sin alumno.

### Unión automática con la etiqueta NFC

`AssignPulseraMaleta::linkUniquePendingTag` corre dentro de la misma transacción del alta. Une la maleta recién creada con una pulsera de tipo maleta **solo** cuando se cumplen las dos condiciones:

1. El alumno tiene **una** etiqueta (`tipo = maleta`, `hijo_id` del alumno, `equipaje_id` vacío).
2. Ese alumno tiene **una** sola maleta de bodega de 23 kg sin chip.

La maleta de cabina no participa en la asignación NFC. Si la etiqueta fue preasignada antes de que el padre registrara el equipaje, al crear la bodega se completa automáticamente `equipaje_id`. Ver [pulseraNFC.md](./pulseraNFC.md).

### Editar y eliminar

```
Tarjeta de la maleta → Editar
  ↓
Modal de Index.jsx
  ↓
PUT /equipaje/{id}     (el form manda POST con _method=PUT)
  ↓
Una foto nueva reemplaza a la anterior; si no se sube foto, se conserva la guardada
  ↓
No se reenvía WhatsApp
```

Eliminar pide confirmación, borra las tres imágenes y la fila. Si la pulsera solo estaba colgada de esa maleta (sin hijo ni preinscrito, estado Asignada), vuelve a Disponible. Tampoco se envía WhatsApp.

### PDF del padre o del TC

```
Botón Descargar PDF
  ↓
GET /equipaje/export-pdf?hijo={id}
  ↓
DomPDF → resources/views/equipaje/pdf.blade.php
  ↓
El navegador abre el PDF (no se envía por correo)
```

Incluye tipo, fecha, etiqueta, color, marca, lugar, señas y las tres fotos.

### Consulta pública por documento

```
GET /tag/{dni_hijo}          sin sesión
  ↓
EquipajeController@showByDni
  ↓
Equipaje/PublicShow.jsx
  ↓
Lista todas las maletas de ese documento, con fotos ampliables
```

Es distinta del escaneo de la pulsera. El DNI va en la URL.

### Ficha pública de la etiqueta

```
GET /ficha/maleta/{token}
  ↓
FichaPublicaNfc/ShowEquipaje
  ↓
Dueño y viaje siempre
Fotos, color y marca solo si la etiqueta ya tiene equipaje_id
Si no: la ficha sigue pendiente
```

Registrar el formulario no llena `equipaje_id` por sí solo, salvo el caso único de arriba. Un administrador, un TC o un doctor autenticado puede enviar desde esa ficha el parte del viaje (itinerario + mapa), que es el WhatsApp de trazabilidad, no el aviso de registro. El PDF de esa ficha usa `resources/views/equipaje/ficha-publica-pdf.blade.php`.

Si un administrador o TC abre esa ficha y hay un modo NFC activo, el aviso del modo sale solo, al padre y al primer contacto, sin pulsar el botón. La etiqueta de maleta usa el mismo modo que la pulsera del alumno y la pantalla confirma si el mensaje quedó en cola o si hubo un error. Escanear las dos el mismo día no manda el mensaje dos veces. El detalle está en [modos-nfc.md](./modos-nfc.md).

---

## Datos de cada maleta

| Dato | Obligatorio | Columna | Valores |
| --- | --- | --- | --- |
| Hijo | Sí | `hijo_id` | Si hay un solo hijo, queda elegido. Si hay varios, el padre lo elige. |
| Tipo | Sí | `tip_maleta` | Número: `8` cabina o `23` bodega. El texto “Maleta de 8 kg” / “Maleta de 23 kg” lo asigna el código. |
| Color | No | `color` | Negro, Azul, Rojo, Verde, Gris, Blanco, Amarillo, Naranja, Morado, Rosa, Marrón, Celeste |
| Marca | No | `marca` | Texto, máximo 100 |
| Lugar | No | `lugar_regis` | `casa`, `colegio`, `aeropuerto` |
| Etiqueta | No | `num_etiqueta` | Texto, máximo 100. Ejemplo: MF-01 |
| Señas | No | `caracteristicas` | Máximo 120. Cinta, sticker, rayón |
| Foto frente | Sí al crear | `images` | jpeg, png, gif o webp |
| Foto lado | Sí al crear | `images1` | Igual |
| Foto cierre | Sí al crear | `images2` | Candado o cierre |

Al editar las fotos son opcionales: solo se reemplaza el recuadro al que se le pone una imagen nueva.

El navegador comprime cada foto a unos 280 KB y 1280 px de lado (`EQUIPAGE_IMAGE_MAX_BYTES`). El servidor acepta hasta 2048 KB por archivo como tope de seguridad.

---

## WhatsApp de registro

`WhatsAppService::enviarNotificacionEquipaje` arma el texto y lo manda con `enviarTexto` en el contexto `equipaje`. No usa cola: json.pe se llama dentro del `POST /equipaje`.

El mensaje incluye:

- título “Viajes Roxana – Equipaje Registrado”;
- nombre del hijo y tipo de maleta;
- color, marca, lugar y señas, solo si se llenaron;
- fecha `d/m/Y H:i`;
- enlace `https://grupoviajesroxana.com`.

El destinatario es siempre el teléfono de la cuenta del padre (`hijos.user.phone`), también cuando registra el TC. Antes de enviar se quitan `+`, espacios, guiones y el prefijo `51`.

Si no hay teléfono, o json.pe responde mal, se escribe el error en el log y el padre igual ve la maleta en la lista.

---

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Http/Controllers/EquipajeController.php` | Lista, alta, edición, baja, PDF y consulta por DNI |
| `app/Actions/AssignPulseraMaleta.php` | Une la maleta nueva con la etiqueta cuando no hay ambigüedad |
| `app/Models/Equipaje.php` | Fila, URLs de fotos y liberación de la pulsera al borrar |
| `app/Services/ImageStorageService.php` | Guarda y borra las tres fotos |
| `app/Services/WhatsAppService.php` | `enviarNotificacionEquipaje` |
| `resources/js/Pages/Equipaje/Index.jsx` | Formulario, lista, edición y PDF |
| `resources/js/Pages/Equipaje/PublicShow.jsx` | Consulta pública por DNI |
| `resources/js/Pages/FichaPublicaNfc/ShowEquipaje.jsx` | Ficha al escanear la etiqueta |
| `resources/js/Pages/Welcome.jsx` | Tarjeta Equipaje del inicio |
| `resources/views/equipaje/pdf.blade.php` | PDF del listado privado |
| `resources/views/equipaje/ficha-publica-pdf.blade.php` | PDF de la ficha NFC |
| `resources/js/utils/compressImageToMaxSize.js` | Tope de 280 KB / 1280 px en el navegador |

`create`, `show` y `edit` del controller no renderizan página: redirigen a `equipaje.index`. `Equipaje/Create` y `Equipaje/Edit` no existen.

---

## Tablas relacionadas

- `equipajes` — una fila por pieza (`hijo_id`, tipo, etiqueta, color, marca, señas, tres rutas de imagen, lugar).
- `hijos` — dueño de la maleta.
- `users` — padre (`rol = 1`) que recibe el WhatsApp en `phone`.
- `pulseras_nfc` — etiqueta de maleta. `equipaje_id` es opcional hasta que la ficha queda unida.
- `inscripciones` / `subgrupos` — el TC solo ve alumnos de subgrupos con su `tc_id`.

---

## Rutas

| Método | Ruta | Nombre | Quién |
| --- | --- | --- | --- |
| GET | `/equipaje` | `equipaje.index` | Padre o TC, con sesión |
| POST | `/equipaje` | `equipaje.store` | Padre o TC |
| PUT | `/equipaje/{equipaje}` | `equipaje.update` | Padre o TC dueño de esa maleta |
| DELETE | `/equipaje/{equipaje}` | `equipaje.destroy` | Padre o TC dueño de esa maleta |
| GET | `/equipaje/export-pdf` | `equipaje.export-pdf` | Padre o TC |
| GET | `/equipaje/hijo/{hijo}` | `equipaje.index.hijo` | Misma lista, hijo en la ruta |
| POST | `/equipaje/hijo/{hijo}` | `equipaje.store.hijo` | Alta con hijo en la ruta |
| GET | `/tag/{dni_hijo}` | `equipaje.show-by-dni` | Público. Solo dígitos |
| GET | `/ficha/maleta/{token}` | ficha pública NFC | Público. Token hex de 32 caracteres |

Las rutas con sesión viven bajo `auth` + `nocache`. Quien puede tocar un hijo lo decide `User::canManageHijoEquipaje`: el padre de ese hijo, o el TC de su subgrupo.

---

## Reglas de negocio

1. Sin hijo vinculado no hay maleta. El padre no inventa un alumno en esta pantalla.
2. Cada alta exige las tres fotos. Editar puede dejar las que ya estaban.
3. El tipo solo admite `8` (cabina) o `23` (bodega).
4. Se pueden registrar varias piezas por hijo. El botón pasa a “Registrar otra maleta” cuando ya hay al menos una.
5. Cada alumno admite una sola etiqueta NFC de maleta, destinada únicamente a su bodega de 23 kg.
6. El WhatsApp sale al crear, no al editar ni al eliminar, y siempre al padre de la cuenta.
7. Un fallo de WhatsApp no revierte el registro.
8. Borrar la maleta suelta la pulsera: si no queda asignada a hijo ni a preinscrito, el estado vuelve a Disponible.
9. El viaje de un solo día no ofrece la tarjeta Equipaje en el inicio.
10. `/tag/{dni}` muestra todas las maletas de ese documento, sin login.

---

## Decisiones técnicas

**Fecha:** Octubre 2026

### Una sola pantalla en lugar del CRUD de Inertia

**Por qué:** El padre completa un formulario y ve la lista al lado. Crear páginas `Create`, `Show` y `Edit` repetiría el mismo formulario. Esas acciones redirigen a `Index`.

### Comprimir la foto en el navegador

**Por qué:** Tres fotos de celular, sin reducir, superan fácil el tope del request y fallan con señal baja. El front las baja a ~280 KB antes del `POST`. El `max:2048` del servidor queda como red de seguridad.

### Unir la etiqueta solo si hay una candidata

**Por qué:** Con dos maletas y dos stickers no hay forma segura de saber cuál es cuál. `linkUniquePendingTag` no adivina. El caso claro (una y una) sí se cierra solo para que el escaneo muestre las fotos.

**Alternativa descartada:** Asignar siempre la etiqueta pendiente más antigua. Mezcla piezas cuando la familia registra varias maletas el mismo día.

### WhatsApp en el request, no en cola

**Por qué:** Es un solo destinatario (el padre), no el bus entero. El `try/catch` deja seguir el alta si json.pe no responde.

**Diferencia con trazabilidad:** el parte del viaje sí va a `SendTrazabilidadWhatsAppJob`, porque avisa a todo el subgrupo. Ver [trazabilidad.md](./trazabilidad.md).

---

## Posibles errores

| Síntoma | Causa probable |
| --- | --- |
| “Primero vincula a tu hijo” | El padre no tiene hijos en `hijos`. |
| “Elige a qué hijo pertenece esta maleta.” | Hay varios hijos y no se eligió `hijo_id`. |
| “Faltan fotos…” | Falta frente, lado o cierre. |
| “Alguna foto no se cargó bien” | La compresión no bajó de 280 KB. |
| “La foto … es muy pesada” | El servidor recibió más de 2048 KB. |
| 403 al guardar o borrar | El hijo no es del padre ni de un subgrupo del TC. |
| 404 “Hijo no encontrado o no autorizado” | `?hijo=` no pertenece a quien está logueado. |
| Maleta guardada y no llega WhatsApp | `users.phone` vacío, número mal formado, o json.pe caído. El log dice `Error enviando WhatsApp de equipaje`. |
| El escaneo dice ficha pendiente | Hay más de una maleta o más de una etiqueta, y nadie unió `equipaje_id` en el inventario. |
| 404 en `/tag/{dni}` | No existe un hijo con ese `doc_numero`. |

---

## Futuras mejoras

- Encolar el WhatsApp de registro, igual que trazabilidad, para no depender de la red en el `POST`.
- Aviso por correo, hoy no existe plantilla de equipaje.
- Dejar que el padre elija la etiqueta cuando hay varias, en lugar de dejarlas pendientes para el admin.
