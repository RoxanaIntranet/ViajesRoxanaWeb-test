# Módulo de subgrupos

## Resumen

Organizar operativamente a los participantes de un grupo de viaje. Un subgrupo define capacidad, Tour Coordinador (TC), encargados y observaciones para una parte del grupo.

Un subgrupo **no crea una inscripción**. La inscripción pertenece al grupo y la columna nullable `inscripciones.subgrupo_id` registra una asignación operativa posterior.

## Acceso

| Actor | Acceso |
| --- | --- |
| Administrador | Crea y edita subgrupos; asigna, reasigna o retira participantes. |
| Tour Coordinador | Consulta únicamente los subgrupos donde `subgrupos.tc_id` coincide con su usuario. |
| Encargado | Ve sus subgrupos asignados mediante `encargado_id`; registra logística en [su propio panel](../flujo-sistema.md#encargado). |
| Padre o apoderado | No selecciona ni modifica el subgrupo. |

| Método | Ruta | Propósito |
| --- | --- | --- |
| GET | `/grupos/{grupo}` | Subgrupos de un grupo; el alta se hace aquí y “ver inscripciones” abre el detalle. |
| GET | `/subgrupos` | Lista administrativa de subgrupos. |
| GET | `/subgrupos/{subgrupo}` | Detalle y participantes asignados. Con `?from=grupo` el volver regresa al grupo. |
| POST | `/subgrupos/{subgrupo}/asignaciones` | Asignación en bloque de vinculados y pendientes. |
| PATCH | `/inscripciones/{inscripcion}/subgrupo` | Asignar, reasignar o retirar un subgrupo. |
| PATCH | `/participantes/{participante}/subgrupo` | Asignar o retirar el subgrupo de una plaza pendiente. |
| GET | `/check-in` | Redirige a **Asignar alumnos** dentro de Fichas NFC. |
| PATCH | `/check-in/{participante}` | Guarda subgrupo y NFC. |
| GET | `/dashboard-tc/subgrupos/{subgrupo}` | Vista de solo lectura para el TC asignado. |

Las rutas administrativas usan `auth`, `admin` y `nocache`. La vista del TC usa `auth`, `verified`, `tc` y `nocache`.

## Flujo

1. El colegio o la agencia carga la plaza en el padrón del grupo. La plaza puede quedar sin subgrupo.
2. El administrador crea el subgrupo con capacidad y responsables. Puede asignar una plaza pendiente (`participantes.subgrupo_id`) o una inscripción ya vinculada (`inscripciones.subgrupo_id`). El destino debe estar activo, pertenecer al mismo grupo y tener cupo.
3. Al vincular al alumno, la nueva inscripción hereda el subgrupo preasignado. La ocupación suma inscripciones y plazas pendientes, sin contar dos veces a los vinculados.
4. Se puede reasignar o retirar la asignación sin eliminar la inscripción. Si una inscripción cambia de grupo, se retira la asignación anterior.

## Referencias y pruebas

- [Rutas](../../routes/web.php), [modelo](../../app/Models/Subgrupo.php), [administración](../../app/Http/Controllers/SubgrupoController.php), [asignación y cupos](../../app/Actions/AssignSubgrupo.php), [inscripciones](../../app/Http/Controllers/InscripcionController.php) y [panel TC](../../app/Http/Controllers/TcDashboardController.php).
- [Subgrupos del grupo](../../resources/js/Pages/Grupos/ShowSubgrupos.jsx), [detalle administrativo del subgrupo](../../resources/js/Pages/Subgrupos/Show.jsx) y [listado de inscripciones](../../resources/js/Pages/Inscripciones/Index.jsx).
- [Capacidad del grupo](../../tests/Feature/SubgrupoGrupoRulesTest.php), [asignación individual y en bloque](../../tests/Feature/InscripcionSubgrupoFlowTest.php) y [herencia de la preasignación](../../tests/Feature/OperationalPreassignmentTest.php).

## Límites

La capacidad del grupo limita las inscripciones y la suma de capacidades de sus subgrupos. La capacidad de cada subgrupo limita las plazas operativas ocupadas; no es una inscripción adicional. El subgrupo pertenece a la participación en un viaje, no de forma permanente al hijo.

Los pendientes preasignados aparecen en el detalle pero no reciben [trazabilidad](trazabilidad.md) como inscritos. El TC solo gestiona [equipaje](equipaje.md) de inscritos en sus subgrupos. La [ficha NFC](pulseraNFC.md) puede mostrar el subgrupo y sus responsables cuando hay asignación.
