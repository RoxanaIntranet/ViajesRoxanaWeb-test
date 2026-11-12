# Rediseño UX/UI del módulo de asistencia · Rol Encargado

**Módulo analizado:** "Control de subgrupos" (`resources/js/Pages/EncargadoDashboard/Index.jsx`, `app/Http/Controllers/EncargadoDashboardController.php`)  
**Propuesta visual:** `docs/entregables/asistencia-encargado/propuesta-visual.html`  
**Implementación frontend:** `resources/js/Pages/EncargadoDashboard/Index.jsx` (rediseño aplicado y compilado con `npm run build`).  
**Alcance:** se modificó únicamente el frontend del módulo. No se modificó backend, base de datos, migraciones, rutas, permisos ni registros reales.

---

## 0. Notas de evidencia

- No se recibió una captura del módulo actual. El análisis se realizó sobre el código fuente vigente del repositorio.
- Las pruebas de `tests/Feature/EncargadoDashboardTest.php` no se ejecutaron porque MySQL no está disponible en este entorno. El diagnóstico se basa en lectura estática del código.
- La imagen `docs/entregables/image copy.png` corresponde a una checklist operativa para TC, no a la interfaz del módulo de asistencia.

---

## Entregable A · Evaluación UX/UI

### A.1 Problemas principales

| # | Problema | Por qué afecta la experiencia | Cambio recomendado | Prioridad |
|---|---|---|---|---|
| 1 | La asistencia del viaje y la asistencia por actividad se mezclan en una sola lista con filtros. | Obliga al usuario a entender tres filtros (`Participación`, `Actividad`, `Asistencia`) antes de actuar. Aumenta la carga cognitiva y el riesgo de registrar en el contexto equivocado. | Separar en dos pestañas de texto: **Viaje** y **Actividades**. Una tarea por vista. | Crítica |
| 2 | No existe confirmación antes de guardar; cada clic en "Guardar registro" inserta inmediatamente. | No hay oportunidad de detectar un error. Además, el modal abre con la opción "Viajó" seleccionada por defecto (`estado: 'viajo'`), por lo que un clic accidental en "Guardar" marca asistencia. | Selección provisional en la fila, barra "Sin guardar" y pantalla de revisión antes de confirmar. | Crítica |
| 3 | La regla de negocio "el encargado no corrige una asistencia confirmada" no está representada ni aplicada. | La interfaz actual permite enviar otra vez el mismo alumno y el texto dice "Para corregir una asistencia, registra el nuevo estado". El usuario no sabe qué está confirmado. | Estados `Pendiente`, `Sin guardar` y `Confirmado` con candado. Bloqueo visual y servidor. | Crítica |
| 4 | No hay acción grupal. | Un bus con 20–40 alumnos requiere abrir y guardar un modal por alumno. Es lento y aumenta errores. | "Marcar los pendientes como Viajaron/Asistieron", con revisión de cada alumno afectado. | Crítica |
| 5 | El modal concentra seis acciones (`viajo`, `no_viajo`, `asistio`, `no_asistio`, `retirado`, `observacion`). | La pantalla de asistencia se convierte en una herramienta de administración. "Retirado del subgrupo" puede sacar a un alumno del bus con un solo envío. | Dejar solo `Viajó` / `No viajó` y `Asistió` / `No asistió`. Mover retiros a administración. | Crítica |
| 6 | Tres filtros desplegables y una búsqueda antes de la lista. | El usuario debe decidir filtros antes de ver qué hacer. Los filtros no son necesarios para registrar asistencia. | Eliminar filtros de estado y actividad. Mantener solo búsqueda opcional por nombre. | Alta |
| 7 | El estado del alumno se muestra en texto gris pequeño y las actividades en 12 px. | Dificulta escanear la lista, sobre todo en exteriores o con vista cansada. | Estado con píldora de texto + icono, mínimo 13–15 px; nombres a 17 px. | Alta |
| 8 | Objetivos táctiles pequeños (`px-4 py-2 text-sm`, selects por defecto). | Por debajo de 44 × 44 px recomendados. Aumenta pulsaciones erróneas en móvil. | Botones mínimo 48 × 48 px y pestañas de 50 px. | Alta |
| 9 | No hay feedback de éxito visible. | El controlador devuelve `back()->with('success', 'Registro guardado.')`, pero `EncargadoDashboard/Index.jsx` no renderiza `flash.success`. El usuario solo ve que el modal se cierra. | Pantalla o banner "Asistencia guardada" con hora y cantidad, tras respuesta del servidor. | Alta |
| 10 | El refresco automático cada 10 segundos puede sobrescribir selecciones. | `usePoll` recarga `subgrupos` aunque el usuario esté seleccionando o en revisión. No hay protección de estado sucio. | Pausar el refresco con cambios sin guardar o en revisión; ofrecer "Actualizar" manual y "Última actualización". | Alta |
| 11 | El botón flotante de WhatsApp se renderiza para el encargado. | Es un elemento de 80–96 px que puede cubrir alumnos o la barra fija de confirmación. | Ocultar el flotante en este módulo u ofrecer "Ayuda" en la barra superior. | Alta |
| 12 | Errores genéricos y sin manejo de conexión. | Los errores de validación aparecen al final del modal; un fallo de red no muestra un estado claro ni conserva la selección. | Alertas inline con `role="alert"`, estado sin conexión, selecciones conservadas y reintento. | Alta |
| 13 | Varios subgrupos se muestran uno debajo de otro y los filtros mezclan actividades de grupos distintos. | La página se vuelve muy larga. `actividadesUnicas` mezcla actividades de grupos diferentes; seleccionar una de otro grupo oculta alumnos sin explicación. | Mostrar un subgrupo a la vez con "Cambiar" visible solo si hay más de uno. Acotar actividades al subgrupo seleccionado. | Media |
| 14 | Texto técnico expuesto: "Pendiente de vinculación", "Historial de movimientos y asistencia". | No aporta a la tarea de asistencia y puede confundir o alarmar. | Eliminar etiquetas técnicas. Mostrar solo nombre, estado y acción. | Media |
| 15 | La asistencia por actividad se distingue solo por color (rojo/verde). | Depender solo del color falla para daltonismo y para usuarios mayores. | Texto + icono + color semántico consistente. | Media |
| 16 | Estados vacíos y no habilitados están resueltos con texto ámbar dentro del modal. | No explican qué pasó ni qué hacer. | Tarjetas de estado con título, explicación y acción siguiente. | Media |
| 17 | El modal exige observación para "No viajó" y "No asistió" sin indicarlo claramente. | El usuario puede pulsar "Guardar" y recibir un error inesperado. | Si se mantiene la observación, hacerla opcional o visible y clara; recomendado eliminarla para asistencia. | Media |
| 18 | Inconsistencia visual con la identidad: `#b9272d`, `#E53935`, degradados y sombras. | La pantalla se ve distinta del resto y menos profesional. | Usar tokens planos: rojo institucional, blanco, gris oscuro y grises neutros. | Baja |

### A.2 Problemas técnicos que afectan la UX

- El modal abre con `estado: 'viajo'` preseleccionado, por lo que guardar sin revisar puede marcar asistencia incorrecta.
- La lista carga todos los registros y luego toma 100 para el historial; en viajes largos puede degradar el rendimiento.
- `actividadesUnicas` mezcla actividades de distintos grupos, mientras que `store` valida por `grupo_id`.
- La observación es obligatoria para `no_viajo`, `no_asistio`, `retirado` y `observacion`, pero la interfaz no lo comunica bien.
- No se muestra el mensaje `flash.success` aunque el controlador lo envía.

---

## Entregable B · Propuesta visual

La propuesta completa está en `docs/entregables/asistencia-encargado/propuesta-visual.html`. Contiene 7 pantallas de flujo principal y 13 pantallas de estados.

### B.1 Arquitectura de navegación

- **Barra superior:** logotipo de Viajes Roxana, acción visible "Ayuda".
- **Encabezado de página:** título "Asistencia", identificación del bus/subgrupo y nombre del colegio/destino.
- **Pestañas:** `Viaje` y `Actividades`, visibles y sin menús ocultos.
- **Contexto de bus:** texto `Bus 3 · Grupo A` con enlace "Cambiar" solo cuando el encargado tiene más de un grupo.
- **Sin filtros** de estado ni actividad. Solo búsqueda opcional por nombre.

Esta arquitectura aplica el principio de una tarea por vista y evita la mezcla entre asistencia del viaje y asistencia por actividad.

### B.2 Pantallas principales

1. **Viaje · inicio** – resumen, acción grupal, búsqueda y lista con estados.
2. **Viaje · selección individual** – una fila cambia a "Sin guardar" y aparece la barra de confirmación.
3. **Viaje · acción grupal** – todos los pendientes quedan seleccionados; los confirmados no se tocan.
4. **Revisar y confirmar** – lista completa de afectados, excepciones editables y advertencia de bloqueo.
5. **Guardado y bloqueado** – confirmación con hora, cantidad y filas bloqueadas.
6. **Actividades · inicio** – selector de actividad, resumen independiente y lista con Asistió / No asistió.
7. **Actividades · revisar** – mismo flujo de confirmación, pero solo para la actividad seleccionada.

### B.3 Anatomía de la fila de alumno

- Nombre completo a 17 px, peso 750.
- Píldora de estado con texto e icono.
- Línea secundaria solo cuando aporta: `Confirmado 10:42 · bloqueado`, `Sin guardar · se guardará al confirmar` o `Actualizado por administración`.
- Dos botones de 48 px: `Viajó` / `No viajó` o `Asistió` / `No asistió`.
- Fila confirmada: sin botones, con candado y hora.

No se usan tarjetas grandes por alumno; la lista es un contenedor único con divisores de 1 px.

### B.4 Confirmación y bloqueo

1. El encargado toca una opción en la fila o usa la acción grupal.
2. La fila queda marcada como `Sin guardar`; la barra inferior muestra la cantidad de cambios.
3. La pantalla de revisión lista todos los alumnos afectados y permite cambiar excepciones.
4. La advertencia dice: "Al confirmar, estos registros quedarán bloqueados. Solo administración podrá corregirlos."
5. El botón principal dice `Confirmar y guardar N registros`.
6. El botón muestra `Guardando…` y bloquea la edición hasta la respuesta.
7. Solo con respuesta exitosa se muestra `Asistencia guardada` con cantidad y hora.
8. Las filas confirmadas pasan a `Confirmado` con candado y dejan de tener botones.

### B.5 Estados diseñados

- Alumno pendiente de registro.
- Asistencia registrada correctamente.
- Registro confirmado y bloqueado.
- Actividad todavía no habilitada.
- Sin actividades disponibles.
- Sin alumnos asignados.
- Sin resultados de búsqueda.
- Guardando información.
- Error al guardar.
- Sin conexión a internet.
- Datos no sincronizados.
- Registro modificado posteriormente por administración.
- Carga de información con esqueleto.

### B.6 Identidad visual y accesibilidad

- Rojo institucional `#B9272D` solo en barra superior, pestaña activa y acción principal.
- Blanco para superficies y gris oscuro para texto principal.
- Grises neutros para elementos secundarios.
- Sin degradados ni sombras en la interfaz.
- Botones mínimo 48 × 48 px; pestañas 50 px; búsqueda 48 px.
- Texto principal mínimo 16 px; nombres 17 px.
- Estados con icono + texto, no solo color.
- El botón flotante de WhatsApp debe ocultarse o reservar espacio para no tapar la barra fija.

---

## Entregable C · Explicación del flujo

### Flujo del encargado

1. Inicia sesión y entra a **Asistencia**.
2. Ve la barra superior con el logotipo y la identificación de su bus o subgrupo.
3. Elige la pestaña **Viaje** o **Actividades**.
4. En **Viaje**, ve cuántos alumnos tiene, cuántos registró y cuántos faltan.
5. Para un alumno, toca `Viajó` o `No viajó`.
6. Para varios, toca `Marcar los pendientes como Viajaron`.
7. Las selecciones quedan marcadas como `Sin guardar`; la barra inferior indica la cantidad.
8. Toca `Revisar y confirmar`.
9. En la revisión, cambia las excepciones si es necesario.
10. Lee la advertencia: los registros quedarán bloqueados.
11. Toca `Confirmar y guardar N registros`.
12. El botón muestra `Guardando…` y no se puede usar otra vez.
13. Si el servidor confirma, aparece `Asistencia guardada` con cantidad y hora.
14. Las filas pasan a `Confirmado` con candado y sin botones.
15. En **Actividades**, elige una actividad habilitada, registra `Asistió` o `No asistió` y repite la confirmación.
16. Si hay un error, la selección se conserva y se puede reintentar.

### Cantidad razonable de pasos

- Registro individual: 3 acciones (elegir estado, revisar, confirmar).
- Registro grupal: 4 acciones (marcar todos, revisar, ajustar excepciones, confirmar).
- No se exige observación para asistencia, lo que reduce pasos y errores.

---

## Entregable D · Diagnóstico técnico

### D.1 Componentes actuales involucrados

- `app/Http/Controllers/EncargadoDashboardController.php`
- `resources/js/Pages/EncargadoDashboard/Index.jsx`
- `app/Models/Subgrupo.php`
- `app/Models/GrupoItinerario.php`
- `app/Models/PresenciaViaje.php`
- `app/Http/Controllers/MonitoreoController.php`
- `resources/js/Components/WhatsAppFloatButton.jsx`
- `app/Http/Middleware/HandleInertiaRequests.php`
- `routes/web.php`
- `tests/Feature/EncargadoDashboardTest.php`

### D.2 Endpoints y modelos

- `GET /dashboard-encargado` (`EncargadoDashboardController@index`) renderiza la página.
- `POST /dashboard-encargado/subgrupos/{subgrupo}/registros` (`EncargadoDashboardController@store`) inserta un registro.
- No existe endpoint para actualizar, borrar, confirmar o consultar asistencias por administración.
- Modelo de asistencia: no hay modelo Eloquent; se usa `DB::table('encargado_registros')`.
- Actividades: `GrupoItinerario`, que en realidad es el itinerario/mensajes del grupo, no una entidad de actividad dedicada.

### D.3 Tablas correspondientes

`encargado_registros` (migración `2026_11_10_000001_add_encargado_operations.php`):

- `id`
- `subgrupo_id` (FK `subgrupos`, cascade)
- `usuario_id` (FK `users`, null on delete)
- `inscripcion_id` (FK `inscripciones`, cascade)
- `participante_id` (FK `participantes`, cascade)
- `actividad_id` (FK `grupo_itinerarios`, null on delete)
- `alumno` (texto, nombre copiado)
- `estado` (string 30)
- `observacion` (texto, nullable)
- `created_at`, `updated_at`
- índice `subgrupo_id, created_at`

`presencias_viaje` es una tabla distinta, usada por Monitoreo y NFC para presencia diaria. No está conectada con `encargado_registros`.

### D.4 Estado de integración con administración

**No existe integración operativa.** El panel de administración no consulta `encargado_registros`: no hay controlador, ruta ni vista que la lea. El módulo de Monitoreo usa `presencias_viaje`, por lo que no muestra lo registrado por el encargado.

El flujo real termina en la base de datos:

`Encargado → Inertia POST → EncargadoDashboardController@store → DB::table('encargado_registros')->insert(...) → base de datos`

No continúa hacia un panel administrativo.

### D.5 Respuestas a las 10 preguntas de integración

| # | Pregunta | Hallazgo | Estado |
|---|---|---|---|
| 1 | ¿Dónde se guarda la asistencia general del viaje? | En `encargado_registros`, con `estado` `viajo` o `no_viajo`, `subgrupo_id`, `usuario_id` e `inscripcion_id`/`participante_id`. | Confirmado |
| 2 | ¿Dónde se almacena la asistencia por actividad? | En la misma tabla, con `estado` `asistio` o `no_asistio` y `actividad_id`. | Confirmado |
| 3 | ¿Existen tablas y relaciones? | Sí: `encargado_registros` con FK a subgrupo, usuario, alumno y actividad. No hay modelo Eloquent ni restricciones únicas. | Confirmado |
| 4 | ¿Las acciones ejecutan solicitudes reales? | Sí. `form.post(route('encargado.registros.store', ...))` envía POST real y el controlador inserta en BD dentro de transacción. | Confirmado |
| 5 | ¿Los registros quedan asociados correctamente? | Sí al alumno actual, subgrupo, usuario y grupo de la actividad. La actividad pertenece al grupo, no al subgrupo. El nombre del alumno se copia como texto. No se valida que la actividad esté "habilitada" ni su fecha/visibilidad. | Confirmado con salvedades |
| 6 | ¿Los administradores pueden visualizar la misma información? | No. No existe ninguna vista, ruta o controlador que consulte `encargado_registros`. | Confirmado: no |
| 7 | ¿"No asistió" aparece en administración? | Se guarda como `no_asistio`, pero no se propaga a `presencias_viaje` ni a ningún panel administrativo visible. | Confirmado: no en el panel actual |
| 8 | ¿Qué sucede si falla la conexión al guardar? | La solicitud no llega o no responde; `form.processing` termina, el modal puede quedar abierto y no se muestra éxito. El refresco cada 10 s muestra un banner de error. No hay cola ni guardado local. | Inferido por código; no probado en runtime |
| 9 | ¿Hay riesgo de duplicados, inconsistentes o perdidos? | Sí. La tabla es append-only, sin restricción única ni clave de idempotencia. Doble envío puede duplicar. El orden por `id` decide cuál se muestra. Actividades pueden editarse o borrarse y dejar `actividad_id` nulo. | Confirmado como riesgo |
| 10 | ¿Los permisos impiden modificar una asistencia confirmada? | No existe concepto de confirmación. El servidor permite nuevos inserts para el encargado del subgrupo activo. La UI actual incluso invita a corregir. Administración tampoco tiene endpoint de corrección. | Confirmado: no |

### D.6 Funcionalidades verificadas por lectura estática

- El encargado solo ve subgrupos donde `encargado_id = user.id`.
- El controlador valida rol 5 y estado activo.
- `store` valida que el subgrupo pertenezca al encargado y esté activo.
- `store` valida que el alumno pertenezca al subgrupo.
- `store` valida que `actividad_id` exista en `grupo_itinerarios` del mismo grupo.
- Se rechazan alumnos y actividades de otros grupos (cubierto por pruebas existentes).
- Los registros se guardan con `usuario_id`, `subgrupo_id`, alumno y timestamp.
- El refresco cada 10 segundos usa Inertia `usePoll` y muestra banner en error.
- El botón flotante de WhatsApp se muestra para encargado porque no está excluido.
- El mensaje `flash.success` se comparte pero no se renderiza en esta página.

### D.7 Problemas detectados

1. La asistencia del encargado no llega al panel de administración.
2. No hay estado de confirmación ni bloqueo real.
3. Las actividades son mensajes del itinerario, no actividades dedicadas ni habilitables.
4. Borrar o editar un mensaje de itinerario puede dejar asistencias de actividad huérfanas.
5. La tabla no tiene restricciones únicas ni idempotencia.
6. No hay endpoint de corrección para administración, aunque la regla de negocio lo exige.
7. No hay feedback de éxito visible para el usuario.
8. El refresco automático no protege selecciones no guardadas.
9. No hay manejo de conexión ni reintento claro.
10. La observación obligatoria para asistencia negativa no está bien comunicada.

### D.8 Cambios técnicos necesarios para una implementación posterior

| Área | Cambio necesario | Prioridad |
|---|---|---|
| Modelo de actividad | Crear entidad de actividad dedicada con `habilitada`, fecha, hora, título y relación con grupo/subgrupo. O añadir campos explícitos si se reutiliza itinerario. | Alta |
| Asistencia | Tablas de estado actual con unicidad por alumno/actividad y campos `confirmado_at`, `confirmado_por`, `creado_por`. | Alta |
| Confirmación | Endpoint por lote con transacción, validación completa, bloqueo por fila y clave de idempotencia. | Alta |
| Permisos | Bloqueo real para encargado una vez confirmado; endpoint de corrección solo administración con auditoría. | Alta |
| Administración | Vistas, filtros y exportación para consultar y corregir asistencias por bus, actividad y alumno. | Alta |
| Feedback | Renderizar `flash.success` o devolver resultado estructurado; manejar errores de red y conflictos. | Alta |
| Concurrencia | Detectar cambios simultáneos y pedir actualización sin sobrescribir. | Media |
| Refresco | Pausar polling con estado sucio; mostrar última actualización. | Media |
| Migración | Convertir `encargado_registros` existentes a nuevo modelo, deduplicar y conservar historial. | Media |
| Pruebas | Feature tests para permisos, confirmación, bloqueo, lotes, conflictos, actividades no habilitadas y estados de error. | Media |

### D.9 Lo confirmado y lo no verificado

**Confirmado por código:**
- Existencia y estructura de `encargado_registros`.
- Escritura real en base de datos.
- Asociación con subgrupo, usuario y alumno.
- Ausencia de integración con administración.
- Ausencia de concepto de confirmación/bloqueo.
- Riesgo de duplicados y datos huérfanos.

**No verificado (requiere pruebas adicionales):**
- Ejecución real de las pruebas de feature (MySQL no disponible).
- Comportamiento exacto ante fallo de red o doble envío.
- Existencia de consultas manuales o procesos externos que lean `encargado_registros`.
- Estado real de la base de datos frente a las migraciones.
- Carga y rendimiento con viajes largos.

---

## Anexo A · Matriz de estados

| Estado | Qué ve el usuario | Qué puede hacer |
|---|---|---|
| Pendiente | Píldora ámbar "Pendiente" | Elegir Viajó / No viajó |
| Sin guardar | Píldora ámbar "Sin guardar" + selección en botón | Cambiar opción o confirmar |
| Confirmado | Píldora de estado + "Confirmado HH:MM · bloqueado" | Solo ver |
| Actualizado por administración | Píldora de estado + nota azul con fecha | Ver detalle |
| Actividad no habilitada | Tarjeta con candado y explicación | Elegir otra actividad o volver |
| Sin actividades | Tarjeta con calendario y explicación | Volver a Viaje |
| Sin alumnos | Tarjeta con usuarios y explicación | Contactar a la agencia |
| Sin resultados | Tarjeta con búsqueda y explicación | Borrar búsqueda |
| Guardando | Botón con spinner y banner "No cierres esta pantalla" | Esperar |
| Error al guardar | Banner rojo + selecciones conservadas | Reintentar |
| Sin conexión | Banner oscuro + barra deshabilitada | Reintentar cuando haya red |
| Datos no sincronizados | Banner ámbar + última actualización | Actualizar |
| Cargando | Esqueleto + "Cargando alumnos…" | Esperar |

## Anexo B · Textos recomendados

- Título: `Asistencia`
- Contexto: `Bus 3 · Grupo A`
- Viaje: `Colegio Buen Pastor · Punta Cana`
- Resumen: `18 de 24 registrados` · `6 pendientes`
- Desglose: `Viajaron 16` · `No viajaron 2`
- Acción grupal: `Marcar los 6 pendientes como Viajaron`
- Búsqueda: `Buscar alumno por nombre`
- Fila pendiente: `Pendiente`
- Fila confirmada: `Confirmado 10:42 · bloqueado`
- Revisión: `Al confirmar, estos registros quedarán bloqueados. Solo administración podrá corregirlos.`
- Botón: `Confirmar y guardar 6 registros`
- Éxito: `Asistencia guardada` · `6 registros guardados. Ya no se pueden editar desde tu cuenta.`
- Sin actividades: `No hay actividades disponibles`
- Actividad no habilitada: `Esta actividad aún no está habilitada`
- Sin alumnos: `No tienes alumnos asignados`
- Sin resultados: `No encontramos ese nombre`
- Sin conexión: `Sin conexión. No se pueden guardar cambios.`
- Datos desactualizados: `Datos sin actualizar`
- Administración: `Administración actualizó 1 registro`

## Anexo C · Checklist de accesibilidad

- [ ] Texto principal mínimo 16 px.
- [ ] Botones mínimo 48 × 48 px.
- [ ] Contraste WCAG AA en texto y estados.
- [ ] Estados con icono + texto.
- [ ] Foco visible de 3 px.
- [ ] Sin gestos obligatorios.
- [ ] Sin menús ocultos para la navegación principal.
- [ ] Barra fija no tapada por WhatsApp.
- [ ] Zoom 200 % sin pérdida de información.
- [ ] Mensajes de éxito y error con roles semánticos.

---

## Implementación frontend realizada

Se aplicó el rediseño en `resources/js/Pages/EncargadoDashboard/Index.jsx` manteniendo el backend actual.

Cambios implementados:

- Pestañas `Viaje` y `Actividades`.
- Resumen con cantidad asignada, registrada y pendiente.
- Búsqueda por nombre.
- Filas compactas con nombre completo, estado y dos botones grandes.
- Selección provisional con píldora `Sin guardar`.
- Acción grupal para marcar pendientes.
- Revisión antes de guardar.
- Guardado secuencial con progreso `Guardando X de N`.
- Mensaje de éxito con cantidad y hora.
- Estados vacíos, sin resultados, sin conexión y error al guardar.
- Selector de actividad y resumen independiente.
- Compilación verificada con `npm run build`.

Limitaciones por mantener el backend actual:

- No se muestra `Confirmado y bloqueado`, porque el backend no tiene estado de confirmación ni bloqueo real. Se muestra `Registrado`.
- La observación obligatoria del backend para asistencias negativas se envía como `Sin observación` por defecto.
- El guardado grupal es secuencial; si falla a mitad, se detiene y conserva las selecciones restantes.
- La integración con administración sigue sin existir.

**Conclusión:** el módulo actual es funcional y escribe realmente en base de datos, pero no cumple la regla de confirmación/bloqueo y no está conectado con administración. La propuesta rediseña la experiencia para separar contextos, proteger contra errores accidentales y dejar claro qué quedó guardado. La implementación frontend ya refleja esa propuesta sin alterar el backend.