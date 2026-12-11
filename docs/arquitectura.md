# Arquitectura del sistema

[Índice de documentación](../README.md) · [Flujo del sistema](flujo-sistema.md) · [Datos y relaciones](#datos-y-relaciones) · [Rutas y acceso](rutas-y-acceso.md)

Viajes Roxana es un monolito Laravel para viajes escolares: la misma aplicación sirve la intranet, las consultas públicas y la API de integración. Este mapa describe el código y la configuración versionada; no certifica qué procesos, servicios o clientes están activos en un despliegue.

## Stack y superficies

- **Backend:** Laravel 12 sobre PHP `^8.2`, según [Composer](../composer.json). Eloquent modela el dominio; MySQL es la base prevista en [.env.example](../.env.example) y [Compose](../compose.yaml), no la única conexión que admite Laravel.
- **Interfaz:** React 18 e Inertia 2, con Vite, Tailwind CSS y Ziggy. Laravel devuelve una página Inertia con sus datos o una redirección; `resources/js/app.jsx` resuelve la pantalla de `Pages/`. Blade provee la plantilla raíz y también tiene usos propios, como vistas públicas de GPS y plantillas de correo. Dependencias en [package.json](../package.json).
- **Web de sesión y público:** [web.php](../routes/web.php) concentra páginas, formularios, JSON interno y enlaces públicos. Los endpoints JSON bajo `/api/mapbox` y `/api/hijo-location` declarados allí siguen siendo web de sesión, no API móvil. El arranque y los alias de middleware se registran en [bootstrap/app.php](../bootstrap/app.php).
- **API de integración:** [api.php](../routes/api.php) expone `/api/v1/endpoint`. Su [contrato y permisos](rutas-y-acceso.md#api-de-integración) son distintos de los de la web.

## Capas y carpetas

- `resources/js/Pages`, `Components`, `Layouts`, `hooks` y `utils`: pantallas servidas por Inertia y piezas de interfaz. Para identificar la versión vigente de una pantalla, seguir la ruta y el componente que realmente monta; la existencia de un archivo no implica uso.
- `app/Http/Controllers` y `app/Http/Middleware`: entrada HTTP, validación, autorización y composición de respuestas. `Controllers/Api` contiene los controladores de integración. Los filtros de sesión y rol no sustituyen los controles de propiedad o asignación del recurso.
- `app/Actions`: operaciones reutilizadas por distintos puntos de entrada. `AssignSubgrupo`, las acciones de asignación NFC y `VincularPreinscripcion` usan transacciones y bloqueos para conservar cupos, destinos y vínculos coherentes.
- `app/Models` y `database/migrations`: relaciones, reglas cercanas al dato y evolución del esquema.
- `app/Services`, `app/Jobs` y `app/Console/Commands`: reglas compartidas, adaptadores externos, trabajos de cola y comandos. `app/Imports` y `app/Exports` agrupan piezas de importación/exportación. [routes/console.php](../routes/console.php) registra las tareas periódicas; `config/` define las conexiones y proveedores.

## Dependencias y límites de ejecución

- **Persistencia y archivos:** los registros de negocio viven en la base relacional. Los documentos de viaje y los archivos de autorización se sirven desde disco privado con controles de acceso.
- **Comunicaciones:** Laravel Mail usa el transporte configurado; `WhatsAppService` integra json.pe para texto y archivos. Un comando distinto usa Twilio para notificaciones pendientes. El botón de soporte `wa.me` abre un chat y no representa un envío de la aplicación.
- **Cola y calendario:** con una conexión asíncrona (`database` o `redis`, por ejemplo), un worker procesa jobs de trazabilidad, avisos NFC, mensajes a alumnos y avisos de fichas completas. Los avisos programados usan un job demorado y un comando de respaldo cada minuto. El calendario no reemplaza al worker; la mensajería masiva directa llama al proveedor dentro de la petición. Ver [Operación](operacion.md#procesos-periódicos).
- **Mapas y ubicación:** Mapbox GL y `MapboxController` atienden mapas y consultas cartográficas; `GpsService` consulta otro proveedor para los dispositivos del grupo. El cliente Redis se configura en el entorno: Composer incluye Predis y `.env.example` selecciona PhpRedis. Las fuentes y sus límites se distinguen en [Datos y relaciones](#datos-y-relaciones).
- **Archivos y dispositivos:** DomPDF genera documentos y Laravel Excel procesa importaciones y exportaciones. La escritura física de chips usa Web NFC (`NDEFReader`) en un navegador compatible y un contexto seguro; la asignación del inventario y la grabación son operaciones distintas.

## Datos y relaciones

Este mapa describe el esquema esperado tras aplicar las [migraciones](../database/migrations) y las reglas de los [modelos](../app/Models); no refleja los datos ni la configuración de una base desplegada. Una clave foránea comprueba que la fila referenciada existe, pero no garantiza por sí sola la pertenencia al mismo viaje, los cupos ni los permisos.

### Identidad, familia y fichas

- `User` tiene muchos `Hijo` por `hijos.user_id`: esa relación acredita la titularidad familiar. `inscripciones.usuario_id` vincula otra cuenta, pero no reemplaza esa comprobación. `users.email`, `phone` y `dni` tienen unicidad SQL (`dni` admite nulos); `hijos.doc_numero` está indexado, no es único.
- `Hijo` se relaciona con `SaludFicha`, `NutricionFicha` y varios `ContactoEmergencia`. Las fichas tienen `UNIQUE(hijo_id, package_id)`; en MySQL esa clave admite varias filas con `package_id` nulo y el perfil suele leer la primera ficha del hijo. Salud conserva parte de la ficha en JSON; `nums_emergencia` sigue como respaldo de los contactos estructurados.
- `Grupo.ver_fichas` habilita las fichas a través de las inscripciones; `hijos.ver_fichas` es legado. El aviso de fichas completas espera equipaje si el viaje lo exige (Full Day no lo requiere); por WhatsApp adjunta el PDF sin publicar una URL y puede enviar solo texto si no se prepara el archivo. Ver [flujo familiar](flujo-sistema.md#del-padrón-al-viaje).
- `LoginOtp` guarda un hash, con una fila por `User` y borrado en cascada. `personal_access_tokens` es la tabla polimórfica de Sanctum; OTP, sesión web y tokens de recuperación son mecanismos distintos. Ocultar `password_hijo` en la serialización no cambia cómo se almacena; ver [hallazgos de acceso](rutas-y-acceso.md#hallazgos-defensivos).

### Viaje, cupos y asistencia

- `Paquete` agrupa `Grupo`, `RecorridoPaquete` e `Inscripcion`. El grupo es la salida (fechas, capacidad, código único que admite nulos y doctor); el subgrupo es la unidad operativa (bus, `tc_id`, `encargado_id`). `GrupoItinerario` y `GrupoCronograma` pertenecen al grupo, se ordenan por fecha y hora y se borran en cascada.
- `Participante` es la plaza del padrón, única por `(grupo_id, doc_numero)`. Admite subgrupo, habitación y etiquetas antes de tener cuenta familiar. `Inscripcion` une `Hijo`, `Paquete` y `usuario_id`, con grupo y subgrupo opcionales. `VincularPreinscripcion` crea hijo e inscripción en una transacción, copia asignación, habitación y marca de pulsera puesta, transfiere la ficha NFC de alumno sin cambiar el token y enlaza las referencias del participante. La plaza vinculada no cuenta otra vez como pendiente.
- La aplicación valida cupos, roles y coherencia de grupo/subgrupo. `AssignSubgrupo` cuenta inscritos y plazas pendientes y bloquea filas durante la asignación. Quitar el subgrupo no elimina la plaza; reimportar el padrón escribe el estado `pendiente`. Ver [Subgrupos](modulos/subgrupos.md), [asignación](modulos/asignar-alumnos.md) e [importación](modulos/importacion-alumnos.md).
- `PresenciaViaje` registra la marca diaria por subgrupo y por hijo o participante, con `user_id` como actor. Usa `updateOrCreate`, no una restricción de unicidad para esa clave; `sin_confirmar` elimina la marca. `Inscripcion.trip_attendance_status` representa ausencia del viaje completo. `encargado_registros` conserva actividad, observación y retiro por inscripción o participante sin modelo Eloquent propio. Una marca no implica notificación; ver [Monitoreo](modulos/monitoreo.md).
- Al borrar un grupo, sus subgrupos, participantes e hitos dependientes se borran por FK; en la inscripción, `grupo_id` y `subgrupo_id` se ponen a `NULL` al borrar el destino correspondiente. Otras referencias pueden impedir el borrado del grupo. Un `DELETE` SQL directo no ejecuta los eventos de `User` y `Hijo`.

### Equipaje, NFC y seguimiento

- `Equipaje` pertenece al hijo y se borra con él. `tip_maleta` distingue cabina y bodega; `peso_kg` guarda el límite aplicable al registrar y `peso` el peso informado. El grupo configura kilos por rol; la migración `2026_11_19_120000` transforma los valores históricos `8`/`23`. La aplicación impide repetir tipo por hijo; `resumen_confirmado_at` habilita el PDF familiar y el seguimiento tiene su propia regla temporal. Ver [Equipaje](modulos/equipaje.md).
- `PulseraNfc` tiene token único y referencias opcionales a `Hijo`, `Participante` y `Equipaje` (se ponen a `NULL` al borrar el destino). Las acciones de asignación validan disponibilidad, pertenencia y no duplicación; la unicidad SQL de `participante_id` se retiró al admitir fichas de alumno y de maleta. La ficha de maleta puede reservarse antes del equipaje y solo se usa para bodega. La grabación física no conserva historial; ver [Pulseras](modulos/pulseraNFC.md) y [grabador](modulos/grabador-nfc.md).
- `NfcEventGroup` agrupa `NfcMode`; `NfcModeScan` puede referir modo o hito de itinerario, grupo, hijo, ficha y operador. `NfcAvisoSubgrupo` tiene una fila activa por subgrupo (`UNIQUE`); el aviso automático al abrir la ficha como admin o TC se deduplica por evento, alumno, grupo y día. `NfcEnvioProgramado` guarda fecha y estado de los avisos por grupo/hito y reemplazó `avisos_programados` (migración `2026_11_12_150500`). Ver [Modos NFC](modulos/modos-nfc.md) y [avisos programados](modulos/avisos-programados.md).
- `Trazabilidad` registra hitos o mensajes por paquete, grupo, hijo y subgrupo opcional (incluye `simulado`); `Notificacion` guarda destinatario, mensaje, estado de entrega y subgrupo opcional. La trazabilidad usa el itinerario y puede incluir contactos de emergencia; el mensaje directo usa el cronograma y el celular del alumno, sin crear trazabilidad. Ver [Trazabilidad](modulos/trazabilidad.md) y [mensajes a alumnos](modulos/mensajes-alumnos.md).
- `Geolocalizacion` persiste coordenadas por hijo y paquete sin FK directa al grupo. La ingesta API deja la posición móvil en Redis durante 10 minutos; el job que se encola a las 03:00 de Lima solo recoge claves aún vigentes. No es un historial continuo ni alimenta el mapa familiar, que usa el GPS del grupo. `GpsManual` conserva su propio punto; `VisorGps` tiene un token único y un destino editable de grupo o subgrupo, cuya exclusión no imponen las FK por sí solas. Ver [GPS rápido](modulos/gps-rapido.md) y [visores](modulos/visores-gps.md).

### Autorizaciones

- `Autorizacion` pertenece al grupo y puede segmentarse por subgrupo mediante una tabla pivote con clave primaria compuesta. `AutorizacionVersion` fija texto, hash y anexo (`UNIQUE(autorizacion_id, numero)`). Una edición requiere respuesta nueva; las fichas no sustituyen el consentimiento y el silencio no autoriza.
- `AutorizacionRespuesta` apunta a versión, hijo, inscripción y usuario; tiene código único y `UNIQUE(autorizacion_version_id, hijo_id)`. El hijo puede quedar en `NULL` al borrarse y el registro se conserva. Para responder se verifica la titularidad actual del hijo; `AutorizacionOtp` guarda un desafío por usuario ligado a la respuesta. Anexo y comprobante se sirven desde disco `local`; los documentos del grupo también se descargan con sesión desde [Mis viajes](modulos/mis-viajes.md). Ver [Autorizaciones](modulos/autorizaciones.md).

### Códigos, estados y validaciones

Los valores de negocio se expresan con constantes, validaciones y tipos SQL, no con declaraciones `enum` de PHP o TypeScript.

- **Códigos:** `User::ROLES`: 1 padre, 2 admin, 3 TC, 4 doctor, 5 encargado; `is_admin` coexiste con `rol`. Grupo: 1 promoción, 2 estudio, 3 full day, 4 city. Equipaje: 1 cabina, 2 bodega; condición `sin_danos`/`con_danos`. Pulsera NFC: 1 alumno, 2 maleta; estados 1 disponible, 2 asignada, 3 perdida, 4 bloqueada, 5 dañada.
- **Operación:** `Participante`: `pendiente`, `vinculado`, `cancelado`. `Inscripcion`: `attending`, `absent_trip`. `PresenciaViaje`: `asistio`, `no_asistio`, `falto`, `sin_confirmar`. `NfcMode`: `arrival`, `departure`, `custom`; visibilidad `child`, `luggage`, `internal`. `NfcModeScan`: `queued`, `recorded`, `skipped_activity`, `absent_trip`. `NfcEnvioProgramado`: `programado`, `procesando`, `enviado`, `cancelado`, `fallo`.
- **Autorización:** `borrador`, `publicada`, `cerrada`; finalidad `participacion`, `conformidad`, `eliminar_cuenta`; respuesta `pendiente`, `autorizado`, `no_autorizado`.
- **Enums SQL vigentes:** notificaciones `pendiente`/`enviado`/`fallo`; salud `O`/`A`/`B`/`AB`, Rh `+`/`-`; visor GPS `grupo`/`subgrupo`. Los enums históricos de equipaje y parentescos no describen el esquema final: se eliminó categoría, el tipo de maleta pasó a entero y los parentescos de encargados pasaron a cadena.

### Evidencia y límites

- [Pruebas funcionales](../tests/Feature): `OperationalPreassignmentTest`, `InscripcionSubgrupoFlowTest`, `SubgrupoGrupoRulesTest` (traspaso y cupos); `GrupoItinerarioTest`, `GrupoCronogramaTest`, `GrupoDocumentosTest` (hitos y adjuntos); `PerfilHijoContactosEmergenciaTest`, `GrupoVerFichasTest`, `FichasCompletasPdfTest` (fichas); `GrupoEquipajeConfigTest`, `FamilyLuggageRegistrationTest` (equipaje); `ParticipanteAutoAsignacionPulserasTest`, `NfcModeTest`, `NfcItinerarioAvisoTest`, `NfcEnvioProgramadoTest` (asignación y avisos); `AutorizacionTest`, `AutorizacionTextoTest` (consentimiento). Ver también [pruebas de acceso](rutas-y-acceso.md#pruebas-y-verificación).
- Confirmar migraciones aplicadas, duplicados reales, clientes y workers activos y retención GPS efectiva. Las tablas `g_miembros`, `g_asistencias`, `g_membresias`, `g_metas` y `g_configuracion` tienen migraciones históricas, pero no se encontraron referencias en la aplicación revisada. `cache`, `jobs`, `sessions` y las tablas de recuperación y tokens son infraestructura de Laravel.

## Decisiones transversales

- **Acceso por rol y recurso.** Administración usa `is_admin` en el middleware; `User::isAdmin()` también acepta `rol=2` y no es equivalente. Los permisos de titularidad o asignación se comprueban aparte. Algunos paneles declaran `verified`, pero `User` no implementa `MustVerifyEmail`; eso no acredita verificación obligatoria. Ver [Rutas y acceso](rutas-y-acceso.md).
- **Alta y acceso a la cuenta.** El código de grupo abre el registro en sesión; se comprueba unicidad durante el asistente y se crea la cuenta al finalizar, sin borrador ni inscripción automática. `PostLoginRedirector` centraliza los destinos por rol para contraseña, OTP e invitados ya autenticados. El GET de login es para invitados y el POST permite cambiar de cuenta. La recuperación no inicia sesión y responde de manera uniforme exista o no la cuenta. Ver [Registro](modulos/register.md), [Login](modulos/login.md) y [Recuperación](modulos/recuperacion-contrasena.md).
- **Interfaz incremental.** Se reutilizan primitivas y avisos sin migrar toda la interfaz de una vez; el acceso flotante de WhatsApp se monta una sola vez en la entrada React. Ver [Sistema de diseño](design-system.md).

## Dónde seguir

- [Operación](operacion.md): instalación, configuración, despliegue y diagnóstico.
- [Índice de módulos](modulos/README.md): implementación por función. Registra decisiones propias de un flujo allí, con contexto, motivo y alternativa descartada; usa la [plantilla](modulos/plantilla_modulo.md).
