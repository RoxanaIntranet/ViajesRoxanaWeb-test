# Flujo del sistema: Intranet Viajes Roxana

[README del proyecto](../README.md) · [Índice de módulos](modulos/README.md) · [Arquitectura](arquitectura.md) · [Rutas y acceso](rutas-y-acceso.md)

La intranet conecta el padrón del colegio con la cuenta del apoderado y organiza el viaje por grupos y subgrupos. Esta guía recorre las pantallas y acciones que ofrece el código; las guías enlazadas explican las excepciones, permisos y rutas.

## Del padrón al viaje

1. **Preparar la salida.** Administración crea el paquete y el grupo del viaje: fechas, cupos, código de registro, documentos, equipaje permitido y habilitación de fichas familiares. Asigna doctor al grupo y TC y encargado a cada [subgrupo](modulos/subgrupos.md). Prepara el [itinerario y cronograma](modulos/itinerario-cronograma.md) por separado: el primero aporta hitos y mensajes para familias; el segundo, textos para alumnos.
2. **Cargar y asignar el padrón.** [Importar alumnos](modulos/importacion-alumnos.md) carga las plazas del colegio desde Excel o CSV. En [Asignar alumnos](modulos/asignar-alumnos.md), administración puede indicar subgrupo y asignar pulsera de alumno y etiqueta de bodega, antes o después del vínculo familiar. Las plazas pendientes ya cuentan para el cupo. [Grabar NFC](modulos/grabador-nfc.md) escribe la URL en el chip, individualmente o por lote; guardar la asignación no escribe el chip.
3. **Completar la preparación familiar.** El [apoderado](#familia) crea su cuenta, vincula al estudiante y completa lo que pide el viaje.
4. **Operar y seguir el viaje.** El equipo usa los [paneles de su rol](#paneles-durante-el-viaje). La familia puede abrir el mapa y revisar los puntos registrados del recorrido. Una marca de presencia, un punto del recorrido y el resultado de un WhatsApp responden a preguntas distintas.

## Familia

1. **Crear la cuenta y entrar.** El colegio o la agencia entrega el código de institución. Habilita el [registro](modulos/register.md), no la inscripción del alumno. Los datos de alta son los del apoderado, no los del menor. Al terminar entra automáticamente; si falla un [aviso de bienvenida](modulos/whatsapp-registro.md), la cuenta sigue creada. Para volver a entrar, se usa [contraseña o código por correo o WhatsApp](modulos/login.md); el enlace de [recuperación](modulos/recuperacion-contrasena.md) es otro flujo.
2. **Vincular al estudiante.** En **Vincular Estudiante**, el apoderado busca por tipo y número de documento y fecha de nacimiento. Si el padrón no tiene fecha, se guarda la indicada por el apoderado. El servidor admite Full Day sin fecha, pero el formulario actual la exige. Al confirmar una coincidencia pendiente, se crean el hijo y la inscripción: se hereda el viaje, el grupo y, si ya estaba asignado, el subgrupo. Las fichas NFC pasan al hijo sin cambiar los enlaces. El apoderado recibe confirmación por correo y WhatsApp. Puede vincular a más de un hijo; si no hay coincidencia tras verificar los datos, hay varias o el alumno ya pertenece a otra cuenta, debe acudir a soporte.
3. **Completar los datos del viaje.** En el inicio ve grupo, destino, TC y fechas. **Llenar formularios** muestra el avance y las fichas habilitadas; **Ver servicios** lleva a seguimiento, estado del equipaje y [Mis viajes](modulos/mis-viajes.md) para el itinerario y los documentos disponibles.

### Fichas y equipaje

- **Datos personales:** nombre, documento y fecha de nacimiento son de solo lectura; si no coinciden, se corrigen por soporte. El apoderado puede actualizar género y país de origen, debe registrar el celular del alumno (también se usa en [Mensajes a alumnos](modulos/mensajes-alumnos.md)) y puede dejar una indicación de emergencia de hasta 1000 caracteres. El apoderado es el contacto principal; hace falta al menos un contacto adicional para completar el perfil. Se admiten hasta cinco con nombre, parentesco y teléfono, sin repetir números ni usar el de la cuenta. El primero puede recibir los partes sin crear cuenta; los demás sirven de respaldo.
- **Ficha médica, si está habilitada:** pide grupo sanguíneo y Rh, si hay una condición, medicamentos, alergias u otro seguro. Si la respuesta es afirmativa, pide identificar el dato correspondiente; frecuencia, actuación ante una alergia, póliza, teléfono, vacunas y notas (hasta 2000 caracteres) son opcionales. Una reacción alimentaria grave va en salud.
- **Ficha nutricional, si está habilitada:** pide indicar alergias/intolerancias alimentarias y tipo de alimentación, especificando cuando corresponda. Se pueden añadir indicaciones médicas, alimentos que debe evitar y otras necesidades durante las comidas.
- **Equipaje:** no se ofrece en Full Day. El grupo define tipos y pesos habilitados. El registro familiar y su PDF se detallan en [Equipaje](modulos/equipaje.md); solo la bodega puede vincularse a una etiqueta NFC.

Al guardar una ficha, el apoderado vuelve al inicio. El aviso de fichas completas se encola por correo y WhatsApp cuando están las tres fichas habilitadas y completas, incluido el celular del alumno, y existe equipaje si corresponde; no espera la confirmación del resumen de cada maleta. WhatsApp adjunta el PDF. Si el grupo no habilita salud y nutrición, no se envía ese aviso; la exportación del panel sigue requiriendo equipaje fuera de Full Day.

### Autorizaciones y seguimiento

- **Falta tu autorización** se muestra en el inicio sin afectar el contador de formularios. Cada hijo requiere su propia respuesta y un código distinto al de acceso. El silencio no autoriza. El comprobante se descarga en el inicio y también llega por WhatsApp; una nueva versión exige otra respuesta. La eliminación de cuenta tiene un flujo distinto y borra la cuenta y los hijos vinculados al confirmar. Ver [Autorizaciones](modulos/autorizaciones.md).
- Durante el viaje, **Ver servicios → Ubicación y seguimiento → Ver estado** muestra el mapa si está habilitado y los hitos registrados. Los partes familiares son distintos de los mensajes al alumno y del aviso de fichas completas. La pulsera es una ficha de apoyo, no reemplaza al coordinador.

Para comunicación con familias, conviene indicar un paso por mensaje, distinguir lo obligatorio de lo opcional y decir qué se guardó o a quién acudir.

**Referencias:** [inicio familiar](../resources/js/Pages/Welcome.jsx), [formulario](../resources/js/Components/ModalCreateHijo.jsx) y [acción de vinculación](../app/Actions/VincularPreinscripcion.php), [perfil](../app/Http/Controllers/PerfilHijoController.php), [pantalla de contactos](../resources/js/Pages/PerfilHijo/ContactosEmergencia.jsx) y pruebas de [vinculación](../tests/Feature/HijoControllerTest.php), [contactos y avisos](../tests/Feature/PerfilHijoContactosEmergenciaTest.php) y [habilitación de fichas](../tests/Feature/GrupoVerFichasTest.php).

## Paneles durante el viaje

- **Administración:** gestiona padrón, inscripciones, inventario NFC, GPS y comunicaciones. En [Monitoreo](modulos/monitoreo.md) revisa por bus alumnos vinculados y pendientes, presencia y resultados de avisos. TC y doctor también pueden consultar Monitoreo dentro de sus asignaciones y actualizar o limpiar presencia durante el viaje en curso.
- **Tour Coordinador (TC):** consulta los subgrupos que tiene asignados, su lista de alumnos, avance de fichas y equipaje. Su panel no es el panel general de administración. Abrir una ficha NFC con su sesión puede activar un aviso; esa ficha aplica controles distintos a los del panel.
- **[Doctor](#doctor):** consulta los datos personales, de salud y de nutrición de sus inscritos.
- **[Encargado](#encargado):** lleva la logística del subgrupo.

## Doctor

- **Dashboard Doctor:** después de [iniciar sesión](modulos/login.md), muestra los grupos activos asignados con destino, fechas e inscritos frente al cupo. Los filtros **En curso**, **Próximos** y **Finalizados** se refieren a las fechas del viaje. Si no aparece un grupo, revisar **Todos** y confirmar la asignación.
- **Inscripciones y detalle:** en el grupo se busca por estudiante o apoderado (10 resultados por página). La lista muestra avance de Perfil, Salud y Nutrición, y si hay maletas. El icono del ojo o **Ver detalles** abre información personal y contactos, salud y nutrición si existen, incluidos datos históricos que la ficha familiar actual ya no pide. No permite editar fichas ni inscripciones.
- **Monitoreo:** puede consultar los subgrupos de sus grupos asignados y actualizar o limpiar la presencia en viajes en curso. Esto no le da acceso a configurar GPS, grabar chips ni activar modos NFC.
- **En campo:** escanear con la sesión iniciada en el mismo celular. La [ficha NFC](modulos/pulseraNFC.md) es independiente del dashboard y muestra resúmenes para consulta. Con **Vinculación familiar pendiente** no hay fichas ni contactos; si la ficha no está disponible, avisar al TC. **Llamar al coordinador 24/7** requiere un celular válido; **Enviar mi ubicación** abre WhatsApp al TC, no a la familia. En una urgencia, llamar al TC: **Solicitar asistencia** solo registra un aviso pendiente.
- **Parte manual a la familia:** desde NFC, **Enviar WhatsApp a Apoderado** permite elegir día y mensaje del itinerario o escribir uno. Revisar la vista previa y el enlace si se usa la plantilla fija o `{mapa}`. Se encola para el apoderado y el primer contacto de emergencia disponible, sin repetir número. Escanear con sesión de doctor no dispara el modo automático.

**Referencias:** [rutas](../routes/web.php), [controlador del doctor](../app/Http/Controllers/DoctorDashboardController.php) y [Dashboard Doctor](../resources/js/Pages/DoctorDashboard.jsx). El detalle comprueba `doctor_id` y, para el alumno, la inscripción. Las pruebas de [login con código](../tests/Feature/Auth/LoginOtpTest.php), [ficha NFC](../tests/Feature/FichaPublicaTest.php) y [Monitoreo](../tests/Feature/MonitoreoViajeTest.php) cubren flujos relacionados; no se encontró una prueba dedicada al recorrido completo del dashboard.

## Encargado

La agencia crea una cuenta de encargado (`User::ROL_ENCARGADO`, rol 5), distinta de la cuenta familiar, y la asigna por `subgrupos.encargado_id`. Al guardar la asignación se copian nombre, teléfono y correo al encargado principal del subgrupo; la ficha NFC toma de allí el nombre y teléfono. El panel no permite editarlos.

El panel en uso, **Logística de mi subgrupo**, monta [EncargadoLogisticsV3](../resources/js/Pages/EncargadoDashboard/EncargadoLogisticsV3.jsx) desde su [Index](../resources/js/Pages/EncargadoDashboard/Index.jsx); las otras vistas y el flujo de borrador en lote son versiones no utilizadas. Muestra alumnos inscritos y plazas aún **Por vincular**. Actualiza la lista cada 10 segundos; no guarda cambios sin conexión para enviarlos luego.

### Qué guarda el panel

- **Presencia del día:** comparte `presencias_viaje` con Monitoreo. Sin fila, queda pendiente; `asistio` se muestra como **Asistió** y otro estado guardado como **No asistió**. Volver a marcar actualiza la fila del alumno, subgrupo y fecha. Marcar **No asistió** en este panel borra habitación y pulsera puesta, y bloquea la ficha. Marcar **Asistió** de nuevo permite abrirla, pero no restaura los datos.
- **Habitación y pulsera puesta:** la habitación acepta texto de hasta 40 caracteres; vaciarla borra el valor. La pulsera puesta guarda la hora de la marca y la limpia al desmarcar. No modifica el inventario: el panel solo ofrece el interruptor si hay una pulsera asignada (`estado = 2`), aunque el servidor no repite esta comprobación ni la de presencia al guardar la pulsera. Habitación y marca de pulsera pasan a la inscripción cuando se vincula la plaza.
- **Asistencia por actividad:** es independiente de la presencia del día. Solo admite actividades del itinerario del grupo. Cada marca agrega una fila en `encargado_registros`; el panel toma la más reciente por actividad del historial devuelto (hasta 100 registros). El servidor rechaza guardar habitación o actividad si consta `no_asistio` hoy; no exige una marca afirmativa. La pantalla activa no envía observación ni usa los estados heredados `retirado` (quita al alumno del subgrupo) y `observacion` (solo registra).

### Alcance y soporte

El panel exige una cuenta activa y lista solo los subgrupos propios, incluidos los inactivos. Para guardar, el subgrupo debe estar activo y el alumno debe pertenecer a él; no hay restricción por fechas del viaje. El panel no vincula alumnos, no cambia asignaciones ni itinerarios, no muestra fichas médicas o nutricionales, no configura GPS ni envía avisos. Los permisos de la ficha NFC son independientes.

**Referencias:** [rutas y acceso](rutas-y-acceso.md#operación-de-staff-y-administración), [controlador](../app/Http/Controllers/EncargadoDashboardController.php), [modelo de presencia](../app/Models/PresenciaViaje.php), [asignación](../app/Actions/AssignSubgrupo.php), [vinculación](../app/Actions/VincularPreinscripcion.php) y [pruebas](../tests/Feature/EncargadoDashboardTest.php). Las pruebas cubren asignación, cuenta inactiva, rechazos, historial y retiro heredado; no verifican la interacción de V3 en navegador ni directamente el guardado de habitación y pulsera puesta.

## Consulta pública y NFC

- [Ficha de alumno o maleta](modulos/pulseraNFC.md): el chip abre un enlace con token. Debe estar asignado a un destino válido. Sin sesión se muestran datos del alumno o de la maleta según el vínculo; un alumno aún en el padrón tiene una ficha reducida. En una ficha de alumno vinculado, la sesión amplía la información y nutrición requiere un permiso adicional. El alcance real está en [Rutas y acceso](rutas-y-acceso.md#público-e-integraciones); el token no acredita identidad.
- La ficha de alumno vinculado permite registrar una **solicitud de asistencia**, que queda como notificación pendiente. No equivale a marcar que el alumno asistió al viaje. El envío manual de WhatsApp a la familia se habilita para admin, TC o doctor; el automático tiene otras condiciones.
- [Consulta por DNI](modulos/equipaje.md): `/tag/{dni_hijo}` muestra información de equipaje sin usar NFC. Los [visores GPS](modulos/visores-gps.md) y puntos del [GPS manual](modulos/gps-rapido.md) tienen sus propios enlaces públicos.

## Comunicaciones y GPS

- **Familias:** [Trazabilidad](modulos/trazabilidad.md) permite a administración emitir un aviso a un subgrupo en viaje, con un texto del itinerario o libre y las coordenadas del operador. Registra el evento por hijo y encola WhatsApp para el apoderado y contactos habilitados según las reglas del módulo.
- **Avisos NFC:** con [Modos NFC](modulos/modos-nfc.md), administración activa un aviso del itinerario por subgrupo. Al abrir una ficha con sesión admin o TC, el sistema puede registrar el escaneo y encolar el aviso familiar con deduplicación. Un escaneo registrado de alumno puede marcar presencia en un viaje en curso; escanear maleta no la marca. **Enviar ahora** y [programar un aviso](modulos/avisos-programados.md) no activan el disparo por escaneo. La programación ya guardada puede ejecutarse aunque el teléfono se desconecte; configurar o registrar desde la web requiere conexión.
- **Alumnos y otros destinatarios:** [Mensajes a alumnos](modulos/mensajes-alumnos.md) usa el cronograma o un texto libre y encola WhatsApp al celular del alumno, sin capturar GPS ni generar trazabilidad. La hora del cronograma no programa el envío. [Mensajería masiva](modulos/mensajeria-masiva.md) es otra herramienta: toma una lista de teléfonos y devuelve resultados en la misma petición. Ni el encolado ni el resultado del proveedor acreditan lectura.
- **Mapa y recorrido:** [GPS rápido](modulos/gps-rapido.md) configura enlaces o puntos manuales; un [visor](modulos/visores-gps.md) mantiene una URL pública estable aunque cambie la fuente. En [Ubicación del alumno](modulos/ubicacion_alumno.md), el mapa familiar del alumno usa el enlace del subgrupo y el de equipaje usa el del grupo. La última coordenada web consulta el dispositivo del grupo, no la última trazabilidad ni Redis. Los puntos del recorrido reflejan hitos registrados, no posiciones individuales; la ingesta móvil y su historial son independientes de ese mapa.

## Dónde seguir

- [Arquitectura](arquitectura.md): componentes del sistema y límites de ejecución.
- [Operación](operacion.md): preparación, seguimiento y diagnóstico.
