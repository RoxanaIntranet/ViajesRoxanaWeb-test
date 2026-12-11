# Rutas y acceso

Mapa de acceso basado en [rutas web](../routes/web.php), [rutas API](../routes/api.php), [middleware](../bootstrap/app.php) y controladores. Ver también [Arquitectura](arquitectura.md), [Flujo del sistema](flujo-sistema.md) y [Operación](operacion.md).

## Cómo se decide el acceso

- **Web:** sesión y CSRF de Laravel. `HandleInertiaRequests` cierra la sesión de cuentas inactivas; `PreventBrowserCache` agrega `no-store`; `PreventSearchIndexing` agrega `noindex` en producción. Ninguna cabecera sustituye un permiso.
- **Roles:** `EnsureAdmin` exige `is_admin`, `EnsureTc` exige `rol=3`, `EnsureDoctor` exige `rol=4`. `User::isAdmin()` también acepta `rol=2`; no es equivalente a `EnsureAdmin`. El encargado (`rol=5`) se controla en su propio controlador.
- **Alcance:** los controles por recurso viven en controladores, modelos y consultas. Que Laravel resuelva `{hijo}` o `{grupo}` a un modelo no comprueba titularidad. Los dashboards con `verified` no exigen correo verificado con el modelo `User` actual.

## Sesión y operaciones web

- **Registro y recuperación:** `GET/POST /register`, `POST /register/verify-group` y `/register/check-step-1`: `guest`, y código de grupo validado en sesión para continuar/crear (no inscribe al usuario). `GET /forgot-password` redirige al login; `POST /forgot-password`, `GET /reset-password/{token}`, `POST /reset-password`: invitados.
- **Login:** `GET /login` es `guest`; `POST /login` admite sesión existente para cambiar de cuenta. `LoginRequest` exige cuenta activa y limita intentos por correo/IP. `POST /login/otp/{channels,send,verify}` usa sesión, entrega a destinos registrados y aplica enfriamiento, caducidad y límite de intentos; no está en el grupo `guest`.
- **Cuenta:** `GET/PATCH/DELETE /profile`, `GET/POST /confirm-password`, `PUT /password` y `POST /logout` requieren sesión. `GET /verify-email` y `GET /verify-email/{id}/{hash}` también; el enlace requiere firma y límite `6/min`, igual límite para `POST /email/verification-notification`.
- **Familia y colegio:** `POST /hijos/buscar-preinscripcion` (`10/min`) y `/hijos/vincular-preinscripcion` requieren sesión y rol padre sin bandera admin; la acción cruza documento y fecha según el flujo y sólo vincula una plaza pendiente. `POST /hijos` está fuera del bloque `admin` pero el controlador rechaza el alta manual sin `is_admin` mediante validación. Los demás métodos del recurso `/hijos`, `/hijos-all` y su PDF, asociación NFC y `DELETE /hijos/parent/{user}` sí están bajo ese middleware.
- **Fichas privadas:** `GET /perfil/hijo/{hijo}` y `/pdf`, `POST .../update`, `POST/PUT/DELETE .../{salud,nutricion}`: propietario del hijo. El controlador valida habilitación del grupo al gestionar fichas y completitud para el PDF; no confundirlo con la ficha NFC.
- **Equipaje y viajes:** recurso `/equipaje`, `GET/POST /equipaje/hijo/{hijo}`, `POST /equipaje/{equipaje}/confirmar`, `GET /equipaje/{export-pdf,seguimiento-pdf}`: sesión y `canManageHijoEquipaje` (hijos propios, o inscritos en subgrupos asignados para TC; sin excepción global por ser admin). El PDF familiar exige confirmación; el de seguimiento espera el fin del primer día de viaje. `GET /mis-viajes`, `/mis-viajes/{grupo}` y `/mis-viajes/{grupo}/documentos/{documento}/descargar`: acceso por inscripción de un hijo propio; la descarga además exige grupo activo.
- **Ubicación web:** `GET /hijo-location/{hijo}/{last,history,stats,checkpoints}` y `.../checkpoints/pdf`. `last`, checkpoints y PDF usan `canManageHijoEquipaje`; `history`/`stats` exigen titular del hijo. `GET /api/hijo-location/{hijo}/{last,history,stats}` son alias **web de sesión**, no la API v1. `GET /api/mapbox/token` y `POST /api/mapbox/{reverse-geocode,search-places,calculate-distance,get-route}` también requieren sesión.
- **Autorización familiar:** `GET /mis-autorizaciones/{respuesta}` y sus `GET .../{anexo,comprobante}`, `POST .../{codigo,confirmar}` (`6/min` cada POST). Se exige ser el titular actual del hijo; el estado/plazo, anexo visto cuando corresponde y OTP controlan la confirmación. El comprobante depende de la respuesta y del archivo disponible. Confirmar afirmativamente `eliminar_cuenta` borra la cuenta y cierra su sesión; no es necesario pasar por `DELETE /profile`. Ver [Autorizaciones](modulos/autorizaciones.md).

## Operación de staff y administración

- **Dashboards (`GET`):** `/dashboard` usa `admin`; `/dashboard-tc` y `/dashboard-tc/subgrupos/{subgrupo}` usan `tc` y limitan al `tc_id` propio; `/dashboard-doctor`, `/dashboard-doctor/grupos/{grupo}` y `.../hijos/{hijo}` usan `doctor`, doctor asignado y, para el hijo, inscripción en el grupo. El home `/` redirige a staff operativo a su dashboard según rol.
- **Encargado:** `GET /dashboard-encargado`, `POST /dashboard-encargado/subgrupos/{subgrupo}/registros`, `PUT .../{habitacion,pulsera-puesta}`: sesión, cuenta activa y rol 5; subgrupos activos propios por `encargado_id`. El controlador comprueba pertenencia del alumno y de la actividad al ámbito correspondiente.
- **Monitoreo:** `GET /monitoreo` y `/monitoreo/{subgrupo}`, `PATCH/DELETE /monitoreo/{subgrupo}/presencia`: `User::puedeVerMonitoreo` (admin cualquiera, TC propio, doctor de su grupo). La misma regla admite **escritura y limpieza** en el viaje en curso; la marca valida también que el alumno pertenece al bus.
- **ABM bajo `auth` + `admin`:** incluye `/users`, `/hijos`, `/paquetes`, `/grupos`, `/subgrupos`, `/inscripciones`, `/recorrido-paquetes`, `/Fichas-nfc` (mayúscula) y `/notificaciones`. El [alta de inscripción](../app/Http/Controllers/InscripcionController.php) no es pública: valida grupo/paquete, estado, capacidad y duplicados, y toma el titular del alumno desde el registro del servidor.
- **Acciones admin por dominio:** `POST /importar-alumnos`, `GET /check-in` y `PATCH /check-in/{participante}`; participantes, itinerario y cronograma bajo `/grupos/{grupo}/...` (`GET/POST` colección, `PUT/DELETE` elemento, con acciones adicionales); asignación, estado y GPS en grupos, subgrupos e inscripciones (`POST/PATCH`). Los controladores comprueban que el participante, itinerario o cronograma pertenezca al grupo indicado.
- **NFC, GPS y comunicaciones admin:** `/nfc-modes` y `/nfc-event-groups` administran configuraciones (`GET` donde se declara, `POST/PUT/PATCH/DELETE` para cambios); `/nfc-modes/grupo/{grupo}` concentra activación, envío y programación. `GET /gps/devices`, `/gps-rapido`, `/visores-gps`; `POST/PATCH/DELETE` para configurar visores y GPS manual. `GET /geolocalizacion/{grupo}/history` consulta por hijos inscritos. `/autorizaciones` administra alta/edición, publicación, cierre, reenvío, anexo y exportación. `/trazabilidad`, `/mensajes-alumnos` y `/send-message/bulk` tienen `GET` para pantallas y `POST` para envío o selección de destinatarios.

## Público e integraciones

### Web sin sesión obligatoria

- **NFC:** `GET /ficha/{token}` y `/ficha/maleta/{token}` requieren un token hexadecimal de 32 caracteres, ficha asignada y vínculo válido; ambas admiten `/pdf` para maleta. La ficha de alumno muestra datos personales, de emergencia y viaje; la vista de participantes pendientes es reducida. Salud requiere sesión; nutrición, `is_admin` o rol 2/4. Abrir la ficha con sesión admin/TC puede registrar un escaneo y encolar avisos activos.
- **Acciones NFC:** `POST /ficha/{token}/asistencia` admite visitantes y registra una notificación pendiente para un alumno vinculado. `POST /ficha/{token}/whatsapp` y la selección de destinos se reservan a admin/TC/doctor; la ruta declara `throttle:ficha-whatsapp`.
- **Otros `GET` públicos:** `/tag/{dni_hijo}` muestra datos seleccionados de identificación y equipaje por documento, sin token NFC; `/media/{path}` sirve imágenes válidas del disco `public`; `/gps-manual/{gpsManual}` y `/gps-visor/{visorGps}` resuelven por token la ubicación o fuente configurada. `/` carga datos familiares si hay sesión; `/up` es la ruta de salud del servicio.

### API de integración

Las rutas siguientes usan el prefijo `/api/v1/endpoint`. No son los alias `/api/...` de la web. No hay rutas API registradas de cierre de sesión ni de gimnasio.

- **Sin `auth:sanctum`:** `POST /login` reutiliza `LoginRequest` y la sesión web; `POST /hijo-login` no inicia sesión de alumno. Ambos devuelven un campo `token` legado que no es un token de Sanctum ni habilita acceso Bearer. La API incorpora `StartSession`, pero no se verificó el mecanismo admitido para consumidores externos en el despliegue.
- **Con `auth:sanctum` y control por recurso:** `GET /hijos`, `/hijos/{hijo}` y `/hijos/by-dni/{dni}` comprueban `is_admin` o titularidad.
- **Con `auth:sanctum`, sin control adicional de rol o titularidad observado:** `GET /geolocalizacion`, `/geolocalizacion/{geolocalizacion}`, `/geolocalizacion/{grupo}/history`, `/geolocalizacion/hijo/{location,history}`, `/hijo-location/{hijo}/{last,history,stats}`, `/trazabilidad`, `/trazabilidad/{trazabilidad}` y `/user/notificaciones/{dni}`; `POST /geolocalizacion`. No heredan la autorización ni las fuentes de ubicación de sus homónimas web.

**Contratos de referencia**

- **[Login de alumno](../app/Http/Controllers/Api/AuthController.php):** JSON con `doc_numero` y `password_hijo` como cadenas no vacías; el documento conserva ceros iniciales. `200` devuelve `success`, `message`, `hijo` (con `user` e `inscripciones.grupo.paquete`) y `token`. El [modelo](../app/Models/Hijo.php) oculta `password_hijo` al serializar, pero no proyecta el resto de la respuesta. `422` indica datos inválidos (`errors` si falla la validación de una solicitud JSON) o credenciales no válidas; `500` es un error interno. No exponer detalles internos en el cliente.
- **[Ubicación por documento](../app/Http/Controllers/Api/GeolocalizacionController.php):** `hijo_id` en la ingesta y las consultas `/geolocalizacion/hijo/...` es `doc_numero` como cadena; `{hijo}` y el `hijo_id` de la respuesta de ingesta son el ID interno. La ingesta exige `latitud` y `longitud` numéricas. `paquete_id` es opcional: se valida su existencia o se toma el del grupo inscrito con inicio más próximo a la fecha local de Lima; eso no acredita vigencia ni pertenencia del paquete enviado.
- **Persistencia:** la ingesta devuelve `201` en Redis, no confirma escritura en base de datos; `404` si falta el alumno, `400` si no se resuelve el paquete y `422` para entradas JSON inválidas. `/geolocalizacion/hijo/location` consulta Redis y luego la base; `/geolocalizacion/hijo/history` solo lee la base (`limit`: 1–100, por defecto 30). El [planificador](../routes/console.php) encola la persistencia diaria a las 03:00 de Lima y respalda envíos programados. La posición web en vivo consulta al proveedor mediante `GpsService`; correo y WhatsApp son salidas, no callbacks públicos registrados en la API.

## Hallazgos defensivos

Prioriza verificar la titularidad en los [controladores API](../app/Http/Controllers/Api) y limitar los datos de las [fichas NFC](../app/Http/Controllers/FichaPublicaNfcController.php) al alcance de cada rol.

## Historial de seguridad

El informe del **9 de octubre de 2025** clasificó como crítico el exceso de datos enviados por el formulario público de inscripción y la falta de autenticación en operaciones de datos de la API. Registró corrección y verificación ese día: redujo registros y campos en el servidor y añadió autenticación a la API. No se confirmó el inicio ni el alcance de la exposición, si hubo acceso no autorizado ni el cierre de la revisión de registros. Ese informe no verifica el despliegue actual.

Para nuevos reportes, usar el canal interno, preservar registros con acceso restringido y separar la exposición potencial de los accesos confirmados. Compartir solo evidencia depurada.

## Pruebas y verificación

- **Web:** [Auth](../tests/Feature/Auth) y [perfil](../tests/Feature/ProfileTest.php) cubren sesión, OTP y cuenta. [Hijos](../tests/Feature/HijoControllerTest.php), [inscripciones](../tests/Feature/InscripcionControllerTest.php), [equipaje TC](../tests/Feature/EquipajeTcAccessTest.php), `MisViajesTest`, `HijoLocationTest` y `AutorizacionTest` son referencias de acceso familiar. `EmailVerificationTest` prueba el enlace, no el bloqueo del dashboard.
- **Staff y NFC:** `EncargadoDashboardTest`, `TcDashboardModeStatusTest`, `MonitoreoViajeTest`, `TripCheckpointsTest`, [FichaPublicaTest](../tests/Feature/FichaPublicaTest.php) y `FichaPublicaEquipajeNfcTest`. Para salidas: `TrazabilidadEnviarMensajeTest`, `MensajeAlumnoTest`, `GpsServiceTest` y `NfcEnvioProgramadoTest`. Todos están en [tests/Feature](../tests/Feature).
- **API:** [GeolocalizacionEndpointTest](../tests/Feature/Api/GeolocalizacionEndpointTest.php) verifica `201` con `actingAs` y Redis simulado; no demuestra autenticación real ni aislamiento entre cuentas.
- **Pendiente en ejecución:** esta revisión fue estática. Contrastar el middleware con `php artisan route:list -v` y, con datos sintéticos, verificar accesos permitidos y denegados por rol y titularidad, así como los campos devueltos en JSON, Inertia y PDF. Confirmar que las denegaciones no produzcan escrituras ni envíos, y validar autenticación y límites de frecuencia del entorno según [Operación](operacion.md).
