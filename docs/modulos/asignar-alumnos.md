# Módulo Asignar alumnos

## Objetivo

Permitir al administrador buscar un alumno del padrón por DNI o nombre y asignarle **subgrupo**, **pulsera NFC de alumno** y **etiquetas NFC de maleta** en una sola operación, aunque el padre aún no lo haya vinculado ni registrado el equipaje.

Resuelve el apuro del día del viaje: no hace falta abrir Subgrupos y Fichas NFC por separado, ni esperar a que exista un registro en `hijos`. En campo la señal es baja, así que esta pantalla confirma subgrupo y pulseras en un solo guardado, contra la base de datos, sin llamar a WhatsApp ni a otros servicios externos.

---

## Descripción general

La pantalla vive en Operación → **Asignar alumnos** (`/check-in`).

**Siempre parte de la tabla `participantes` (padrón del colegio).** No busca en `hijos`. Si el alumno ya está vinculado, el participante trae cargados el hijo, la inscripción y la pulsera del hijo solo para mostrar y guardar en el destino correcto.

| Estado del participante | De dónde se lee | Dónde se guarda el subgrupo | Dónde se guarda la pulsera de alumno | Dónde se guardan las maletas |
| --- | --- | --- | --- | --- |
| `pendiente` (el padre no vinculó) | `participantes` | `participantes.subgrupo_id` | `pulseras_nfc.participante_id` (`hijo_id` queda null) | Mismo `participante_id`, `tipo = 2` |
| `vinculado` (el padre ya confirmó) | `participantes` + `inscripciones` / `hijos` | `inscripciones.subgrupo_id` (y se copia el mismo valor en `participantes.subgrupo_id`) | `pulseras_nfc.hijo_id` (`participante_id` queda null) | Mismo `hijo_id`, `tipo = 2` |
| `cancelado` | No aparece en la búsqueda | No se asigna | No se asigna | No se asigna |

Al vincular el padre, **todas** las pulseras del padrón (muñeca y maletas) pasan de `participante_id` a `hijo_id` **sin cambiar el token**.

---

## Flujo del módulo

### Búsqueda

```
Admin
  ↓
GET /check-in?search=DNI o nombre
  ↓
CheckInController@index
  ↓
SELECT participantes (estado ≠ cancelado)
  + grupo, subgrupo, inscripción, hijo, pulsera
  ↓
CheckIn/Index.jsx
```

### Guardar asignación (pendiente)

```
Admin elige subgrupo y, si quiere, pulsera de alumno y/o etiqueta de maleta
  ↓
PATCH /check-in/{participante}
  ↓
AssignSubgrupo → participantes.subgrupo_id
  ↓
AssignPulseraAlumno → pulseras_nfc.participante_id (tipo alumno)
  ↓
AssignPulseraMaleta → pulseras_nfc.participante_id (tipo maleta, sin exigir equipaje)
```

### Guardar asignación (ya vinculado)

```
Admin elige subgrupo y, si quiere, pulsera de alumno y/o etiqueta de maleta
  ↓
PATCH /check-in/{participante}
  ↓
AssignSubgrupo → inscripciones.subgrupo_id
                 (espejo en participantes.subgrupo_id)
  ↓
AssignPulseraAlumno → pulseras_nfc.hijo_id (tipo alumno)
  ↓
AssignPulseraMaleta → pulseras_nfc.hijo_id (tipo maleta)
```

### Qué tabla usa cada paso

```mermaid
flowchart TB
    Admin[Administrador busca por DNI o nombre]
    Padron[Tabla participantes]
    Admin --> Padron

    Padron --> Estado{estado del participante}

    Estado -->|pendiente| SubPend[participantes.subgrupo_id]
    Estado -->|pendiente| NfcPend[pulseras_nfc.participante_id]
    Estado -->|vinculado| SubVinc[inscripciones.subgrupo_id]
    Estado -->|vinculado| NfcVinc[pulseras_nfc.hijo_id]
    Estado -->|cancelado| Rechazo[No se lista ni se asigna]

    Padre[Padre vincula]
    NfcPend --> Padre
    SubPend --> Padre
    Padre --> Hereda[inscripcion hereda subgrupo]
    Padre --> Transfiere[pulsera: participante_id pasa a hijo_id]
    Hereda --> SubVinc
    Transfiere --> NfcVinc
```

1. El admin escribe DNI o nombre. La consulta es solo sobre `participantes`.
2. Si está pendiente, subgrupo y pulsera quedan en el padrón.
3. Si ya está vinculado, el subgrupo se escribe en la inscripción y la pulsera en el hijo. El padrón solo guarda una copia del subgrupo para no desalinearse.
4. Cuando el padre vincula después, la inscripción nace con ese subgrupo y la pulsera cambia de destino sin cambiar el token físico.

---

## Archivos importantes

| Archivo | Responsabilidad |
| --- | --- |
| `app/Http/Controllers/CheckInController.php` | Búsqueda y guardado. Delega reglas a las Actions. |
| `app/Actions/AssignSubgrupo.php` | Cupo, grupo y si escribe en padrón o en inscripción. |
| `app/Actions/AssignPulseraAlumno.php` | Destino de la pulsera de alumno: `participante_id` o `hijo_id`. |
| `app/Actions/AssignPulseraMaleta.php` | Destino de cada etiqueta de maleta, sin exigir `equipaje_id`. |
| `app/Actions/VincularPreinscripcion.php` | Al vincular: hereda subgrupo y transfiere todas las pulseras al hijo. |
| `resources/js/Pages/CheckIn/Index.jsx` | Pantalla: buscar, elegir subgrupo y pulsera. |
| `resources/js/Components/PulseraTypeahead.jsx` | Select buscador de pulseras disponibles (nombre o token). |
| `resources/js/Components/AppNavigation.jsx` | Ítem de menú **Asignar alumnos**. |
| `routes/web.php` | `GET /check-in` y `PATCH /check-in/{participante}`. |

---

## Tablas relacionadas

- `participantes` — entrada única de la pantalla (padrón).
- `inscripciones` — destino del subgrupo cuando el alumno ya está vinculado.
- `hijos` — destino de la pulsera cuando el alumno ya está vinculado.
- `pulseras_nfc` — `participante_id` **o** `hijo_id`, nunca los dos a la vez. Una de alumno y varias de maleta.
- `subgrupos` — cupo operativo (inscripciones + participantes pendientes).
- `grupos` — el subgrupo debe ser del mismo grupo del participante.

---

## Pantallas y rutas

| Método | Ruta | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/check-in` | `check-in.index` | `auth`, `admin`, `nocache` |
| PATCH | `/check-in/{participante}` | `check-in.update` | `auth`, `admin`, `nocache` |

El atajo **Asignar alumnos** en Fichas NFC abre la misma pantalla. El Excel de ese inventario lista, por cada ficha del filtro, el destinatario, su documento, el grupo, el subgrupo y el link público de la pulsera que aquí se asignó.

Esta pantalla **no reemplaza** Subgrupos ni Fichas NFC: es el atajo de búsqueda + las dos asignaciones juntas.

El campo **Pulsera NFC del alumno** es un select buscador (`PulseraTypeahead`): el administrador escribe nombre o token y elige entre las disponibles. Si el alumno ya tiene pulsera de muñeca, el campo sigue editable: reenviar la misma no falla y elegir otra la reemplaza. **Etiquetas NFC de maleta** permite agregar otra etiqueta en cada guardado, aunque el padre no haya registrado el equipaje. Dejar la maleta vacía equivale a no agregar una más.

Si el alumno ya está vinculado, cada etiqueta muestra si tiene ficha o sigue en “Sin ficha”, y se listan las maletas registradas que aún no tienen chip. Al agregar una etiqueta, **Esta etiqueta corresponde a** deja elegir una de esas maletas o “Aún no registrada”. Si todas las maletas ya tienen chip, la pantalla avisa que otra etiqueta quedará pendiente.

---

## Reglas de negocio

- Un usuario no admin no entra a estas rutas.
- La búsqueda no incluye participantes cancelados. Un PATCH directo a un cancelado también se rechaza.
- No lista inscripciones creadas a mano sin fila en el padrón. Si el alumno no está en `participantes`, hay que usar Subgrupos / Fichas NFC / Hijos.
- El subgrupo debe estar activo y ser del mismo `grupo_id` del participante.
- El cupo cuenta inscripciones vinculadas **más** participantes pendientes de ese subgrupo. Vincular no ocupa dos plazas.
- La pulsera de alumno debe ser tipo alumno, estado Disponible y sin destino, **salvo que ya sea la del mismo alumno**.
- Un alumno (pendiente o hijo) no puede tener dos pulseras de **alumno**.
- Un alumno puede tener varias etiquetas de **maleta**, aunque el padre aún no haya registrado el equipaje.
- En un alumno vinculado, el admin puede unir la etiqueta nueva a una maleta ya registrada de ese hijo. Si no elige ninguna, `equipaje_id` queda vacío y la ficha pública sigue pendiente.
- No se puede unir una maleta mientras la plaza sigue pendiente, ni una maleta de otro alumno, ni una maleta que ya tiene etiqueta.
- Si ya tiene pulsera de alumno, el campo permanece editable. Guardar con la misma pulsera (por ejemplo al agregar una maleta) no la rechaza. Elegir otra libera la anterior y asigna la nueva. Las maletas se pueden ir agregando de a una.
- La pulsera de alumno y las de maleta son opcionales; el subgrupo es obligatorio en esta pantalla.
- Al vincular: `inscripciones.subgrupo_id` copia `participantes.subgrupo_id` y **todas** las pulseras pasan a `hijo_id` sin cambiar `token` ni `estado`.

---

## Decisiones técnicas

**Fecha:** Septiembre 2026

La pantalla entra siempre por `participantes` porque esa es la lista del colegio. `hijos` solo existe después de que el padre vincula; si se buscara en `hijos`, los pendientes del día del viaje no aparecerían.

La pulsera del pendiente se guarda en `participante_id` (no se inventa un hijo). Cuando ya hay hijo, se guarda en `hijo_id` porque la ficha pública, salud y WhatsApp viven en el hijo.

El inventario de pulseras disponibles se carga de una vez con la búsqueda del alumno. El campo no es un `<select>` nativo: `PulseraTypeahead` filtra en el cliente por nombre o token, el mismo patrón que `HijoTypeahead` y `GrupoTypeahead`. Alternativa descartada: añadir `react-select` (dependencia nueva) o un endpoint extra de búsqueda (innecesario: la lista ya llega en la página).

**Reenviar la pulsera de alumno al guardar.** El formulario manda `pulsera_id` aunque el operador solo agregue una maleta. `AssignPulseraAlumno::toOperationalParticipant` reutiliza `toHijo` cuando ya está vinculado: si es la misma pulsera, no falla; si es otra, libera la anterior. Alternativa descartada: omitir `pulsera_id` cuando no cambió. Dejaría el campo bloqueado otra vez y no permitiría el recambio en el mismo Guardar.

Alternativa descartada: buscar también inscripciones sin padrón. Ampliaría el alcance y mezclaría dos orígenes en una pantalla pensada para el listado del colegio.

---

## Posibles errores

- Sin coincidencias: el DNI no está en el padrón, está cancelado, o es una inscripción que nunca tuvo participante.
- Subgrupo de otro grupo o inactivo.
- Subgrupo sin cupo (incluye pendientes preasignados).
- Pulsera ya tomada por otro request concurrente: hay que recargar y elegir otra.
- Plaza vinculada sin `hijo_id` o sin inscripción: hay que corregir la vinculación antes de asignar.
- El alumno ya tiene pulsera: se puede dejar la misma o reemplazarla; no se asigna una segunda de tipo alumno.

---

## Futuras mejoras

- Incluir inscripciones sin fila en el padrón, si operación lo pide.
- Permitir quitar la pulsera de alumno desde esta misma pantalla.
- Actualizar la lista de pulseras disponibles sin recargar toda la página.

## Relación con otros módulos

- [subgrupos.md](./subgrupos.md) — cupo y asignación por bloque o ficha.
- [pulseraNFC.md](./pulseraNFC.md) — inventario y ficha pública.
- [flujo-sistema.md](../flujo-sistema.md) — lugar de este paso en el viaje.
