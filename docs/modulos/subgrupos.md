# Módulo de subgrupos

## Objetivo

Organizar operativamente a los participantes de un grupo de viaje. Un subgrupo define capacidad, Tour Coordinador (TC), encargados y observaciones para una parte del grupo.

Un subgrupo **no crea una inscripción**. La inscripción pertenece al grupo y la columna nullable `inscripciones.subgrupo_id` registra una asignación operativa posterior.

## Actores

| Actor | Acceso |
| --- | --- |
| Administrador | Crea y edita subgrupos; asigna, reasigna o retira participantes. |
| Tour Coordinador | Consulta únicamente los subgrupos donde `subgrupos.tc_id` coincide con su usuario. |
| Padre o apoderado | No selecciona ni modifica el subgrupo. |

## Flujo

```mermaid
flowchart LR
    Preinscripcion[Preinscripción] --> Vinculacion[Vinculación del padre]
    Vinculacion --> Inscripcion[Inscripción al grupo]
    Inscripcion --> Pendiente[Sin subgrupo]
    Pendiente --> Asignacion[Asignación administrativa]
    Asignacion --> Subgrupo[Subgrupo]
    Subgrupo --> Operacion[TC, equipaje y trazabilidad]
```

1. El participante queda inscrito en un grupo mediante la vinculación de su pre-inscripción o el CRUD administrativo.
2. La inscripción se crea con `subgrupo_id = null`.
3. El administrador selecciona un subgrupo y asigna una o varias inscripciones sin subgrupo del mismo grupo.
4. También puede reasignar una inscripción desde el listado general o retirarla del subgrupo.
5. Retirar la asignación establece `subgrupo_id = null`; no elimina la inscripción ni saca al participante del viaje.

## Reglas de negocio

1. La capacidad de `grupos.capacidad` limita cuántas inscripciones puede tener el viaje.
2. La capacidad de `subgrupos.capacidad_maxima` limita cuántas inscripciones pueden asignarse a ese subgrupo. La **suma** de esas capacidades no puede superar `grupos.capacidad` (grupo de 30: 20 + 10 sí; 20 + 11 no).
3. Solo se puede asignar una inscripción a un subgrupo activo perteneciente al mismo grupo.
4. Una inscripción puede permanecer sin subgrupo mientras se organiza la operación.
5. Cambiar una inscripción a otro grupo retira automáticamente su asignación anterior.
6. Los participantes sin subgrupo no aparecen en el dashboard, equipaje filtrado ni trazabilidad del TC.
7. El padre no elige subgrupo durante el registro ni durante la vinculación.

## Pantallas y rutas

| Método | Ruta | Propósito |
| --- | --- | --- |
| GET | `/grupos/{grupo}` | Subgrupos de un grupo; el alta se hace aquí y “ver inscripciones” abre el detalle. |
| GET | `/subgrupos` | Lista administrativa de subgrupos. |
| GET | `/subgrupos/{subgrupo}` | Detalle y participantes asignados. Con `?from=grupo` el volver regresa al grupo. |
| POST | `/subgrupos/{subgrupo}/asignaciones` | Asignación en bloque de inscripciones existentes. |
| PATCH | `/inscripciones/{inscripcion}/subgrupo` | Asignar, reasignar o retirar un subgrupo. |
| GET | `/dashboard-tc/subgrupos/{subgrupo}` | Vista de solo lectura para el TC asignado. |

Las rutas administrativas usan `auth`, `admin` y `nocache`. La vista del TC usa `auth`, `verified`, `tc` y `nocache`.

## Archivos principales

| Archivo | Responsabilidad |
| --- | --- |
| `app/Models/Subgrupo.php` | Relaciones, estado y capacidad del subgrupo. |
| `app/Http/Controllers/SubgrupoController.php` | CRUD, detalle y asignación en bloque. |
| `app/Http/Controllers/InscripcionController.php` | Inscripción al grupo y cambio individual de subgrupo. |
| `resources/js/Pages/Grupos/ShowSubgrupos.jsx` | Alta de subgrupos desde el grupo. |
| `resources/js/Pages/Subgrupos/Index.jsx` | Lista administrativa. |
| `resources/js/Pages/Subgrupos/Show.jsx` | Operación de un subgrupo. |
| `resources/js/Pages/Inscripciones/Index.jsx` | Reasignación o retiro individual. |
| `app/Http/Controllers/TcDashboardController.php` | Alcance de lectura del TC. |

## Relación con otros módulos

- **Pre-inscripción:** determina paquete y grupo; no determina subgrupo.
- **Equipaje:** el TC ve equipaje únicamente de participantes asignados a sus subgrupos.
- **Trazabilidad:** los destinatarios se obtienen de las inscripciones asignadas al subgrupo elegido.
- **Ficha NFC:** puede mostrar el subgrupo y sus responsables cuando existe una asignación.

## Decisión técnica

**Fecha:** Agosto 2026

Se conserva `subgrupo_id` nullable en `inscripciones` porque la asignación operativa pertenece a la participación concreta en un viaje, no al hijo de forma permanente.

La inscripción y la asignación se modifican mediante operaciones distintas. Esto evita que retirar a un participante de un subgrupo elimine accidentalmente su inscripción al grupo.
