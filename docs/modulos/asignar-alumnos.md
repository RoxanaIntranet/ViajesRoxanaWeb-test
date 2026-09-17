# Módulo Asignar alumnos

## Objetivo

Permitir al administrador buscar un alumno del padrón por DNI o nombre y asignarle **subgrupo** y **pulsera NFC** en una sola operación, aunque el padre aún no lo haya vinculado.

Resuelve el apuro del día del viaje: no hace falta abrir Subgrupos y Fichas NFC por separado, ni esperar a que exista un registro en `hijos`.

---

## Descripción general

La pantalla vive en Operación → **Asignar alumnos** (`/check-in`).

**Siempre parte de la tabla `participantes` (padrón del colegio).** No busca en `hijos`. Si el alumno ya está vinculado, el participante trae cargados el hijo, la inscripción y la pulsera del hijo solo para mostrar y guardar en el destino correcto.

| Estado del participante | De dónde se lee | Dónde se guarda el subgrupo | Dónde se guarda la pulsera |
| --- | --- | --- | --- |
| `pendiente` (el padre no vinculó) | `participantes` | `participantes.subgrupo_id` | `pulseras_nfc.participante_id` (`hijo_id` queda null) |
| `vinculado` (el padre ya confirmó) | `participantes` + `inscripciones` / `hijos` | `inscripciones.subgrupo_id` (y se copia el mismo valor en `participantes.subgrupo_id`) | `pulseras_nfc.hijo_id` (`participante_id` queda null) |
| `cancelado` | No aparece en la búsqueda | No se asigna | No se asigna |

Al vincular el padre, si la pulsera estaba en el padrón, **el mismo token** pasa de `participante_id` a `hijo_id`. No se crea otra pulsera.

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
Admin elige subgrupo y, si quiere, pulsera (select buscador por nombre o token)
  ↓
PATCH /check-in/{participante}
  ↓
CheckInController@update
  ↓
AssignSubgrupo → participantes.subgrupo_id
  ↓
AssignPulseraAlumno → pulseras_nfc.participante_id
  ↓
participantes + pulseras_nfc
```

### Guardar asignación (ya vinculado)

```
Admin elige subgrupo y, si quiere, pulsera (select buscador por nombre o token)
  ↓
PATCH /check-in/{participante}
  ↓
CheckInController@update
  ↓
AssignSubgrupo → inscripciones.subgrupo_id
                 (espejo en participantes.subgrupo_id)
  ↓
AssignPulseraAlumno → pulseras_nfc.hijo_id
  ↓
inscripciones + pulseras_nfc + participantes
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
| `app/Actions/AssignPulseraAlumno.php` | Destino de la pulsera: `participante_id` o `hijo_id`. |
| `app/Actions/VincularPreinscripcion.php` | Al vincular: hereda subgrupo y transfiere la pulsera al hijo. |
| `resources/js/Pages/CheckIn/Index.jsx` | Pantalla: buscar, elegir subgrupo y pulsera. |
| `resources/js/Components/PulseraTypeahead.jsx` | Select buscador de pulseras disponibles (nombre o token). |
| `resources/js/Components/AppNavigation.jsx` | Ítem de menú **Asignar alumnos**. |
| `routes/web.php` | `GET /check-in` y `PATCH /check-in/{participante}`. |

---

## Tablas relacionadas

- `participantes` — entrada única de la pantalla (padrón).
- `inscripciones` — destino del subgrupo cuando el alumno ya está vinculado.
- `hijos` — destino de la pulsera cuando el alumno ya está vinculado.
- `pulseras_nfc` — `participante_id` **o** `hijo_id`, nunca los dos a la vez.
- `subgrupos` — cupo operativo (inscripciones + participantes pendientes).
- `grupos` — el subgrupo debe ser del mismo grupo del participante.

---

## Pantallas y rutas

| Método | Ruta | Nombre | Middleware |
| --- | --- | --- | --- |
| GET | `/check-in` | `check-in.index` | `auth`, `admin`, `nocache` |
| PATCH | `/check-in/{participante}` | `check-in.update` | `auth`, `admin`, `nocache` |

El atajo **Asignar alumnos** en Fichas NFC abre la misma pantalla.

Esta pantalla **no reemplaza** Subgrupos ni Fichas NFC: es el atajo de búsqueda + las dos asignaciones juntas.

El campo **Pulsera NFC** es un select buscador (`PulseraTypeahead`): el administrador escribe nombre o token y elige entre las disponibles. Si el alumno ya tiene pulsera, se muestra el dato y no se ofrece otra. Dejar el campo vacío equivale a **Asignar después**.

---

## Reglas de negocio

- Un usuario no admin no entra a estas rutas.
- La búsqueda no incluye participantes cancelados. Un PATCH directo a un cancelado también se rechaza.
- No lista inscripciones creadas a mano sin fila en el padrón. Si el alumno no está en `participantes`, hay que usar Subgrupos / Fichas NFC / Hijos.
- El subgrupo debe estar activo y ser del mismo `grupo_id` del participante.
- El cupo cuenta inscripciones vinculadas **más** participantes pendientes de ese subgrupo. Vincular no ocupa dos plazas.
- La pulsera debe ser tipo alumno, estado Disponible y sin `hijo_id` ni `participante_id`.
- Un alumno (pendiente o hijo) no puede tener dos pulseras.
- Si ya tiene pulsera, la pantalla la muestra y no ofrece otra. Para cambiarla se usa Fichas NFC o la ficha del hijo.
- La pulsera es opcional; el subgrupo es obligatorio en esta pantalla.
- Al vincular: `inscripciones.subgrupo_id` copia `participantes.subgrupo_id` y la pulsera pasa a `hijo_id` sin cambiar `token` ni `estado`.

---

## Decisiones técnicas

**Fecha:** Septiembre 2026

La pantalla entra siempre por `participantes` porque esa es la lista del colegio. `hijos` solo existe después de que el padre vincula; si se buscara en `hijos`, los pendientes del día del viaje no aparecerían.

La pulsera del pendiente se guarda en `participante_id` (no se inventa un hijo). Cuando ya hay hijo, se guarda en `hijo_id` porque la ficha pública, salud y WhatsApp viven en el hijo.

El inventario de pulseras disponibles se carga de una vez con la búsqueda del alumno. El campo no es un `<select>` nativo: `PulseraTypeahead` filtra en el cliente por nombre o token, el mismo patrón que `HijoTypeahead` y `GrupoTypeahead`. Alternativa descartada: añadir `react-select` (dependencia nueva) o un endpoint extra de búsqueda (innecesario: la lista ya llega en la página).

Alternativa descartada: buscar también inscripciones sin padrón. Ampliaría el alcance y mezclaría dos orígenes en una pantalla pensada para el listado del colegio.

---

## Posibles errores

- Sin coincidencias: el DNI no está en el padrón, está cancelado, o es una inscripción que nunca tuvo participante.
- Subgrupo de otro grupo o inactivo.
- Subgrupo sin cupo (incluye pendientes preasignados).
- Pulsera ya tomada por otro request concurrente: hay que recargar y elegir otra.
- Plaza vinculada sin `hijo_id` o sin inscripción: hay que corregir la vinculación antes de asignar.
- El alumno ya tiene pulsera: esta pantalla no la reemplaza.

---

## Futuras mejoras

- Incluir inscripciones sin fila en el padrón, si operación lo pide.
- Permitir cambiar o quitar pulsera desde esta misma pantalla.
- Actualizar la lista de pulseras disponibles sin recargar toda la página.

## Relación con otros módulos

- [subgrupos.md](./subgrupos.md) — cupo y asignación por bloque o ficha.
- [pulseraNFC.md](./pulseraNFC.md) — inventario y ficha pública.
- [flujo-sistema.md](../flujo-sistema.md) — lugar de este paso en el viaje.
