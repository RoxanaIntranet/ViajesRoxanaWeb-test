# Flujo del sistema: Intranet Viajes Roxana

## Propósito

La Intranet Viajes Roxana gestiona la operación de viajes escolares y la información de sus participantes. Permite configurar paquetes y grupos, inscribir hijos, mantener fichas de salud y nutrición, registrar equipaje, realizar seguimiento y comunicar novedades a los padres.

La aplicación web funciona con Laravel, Inertia.js y React. Los formularios y páginas no se renderizan como Blade tradicional: Laravel entrega datos y navegación mediante Inertia, y React representa la interfaz.

## Contexto de uso

Dos condiciones marcan cómo se diseña y se opera la intranet.

### Padres de familia

Quien usa las pantallas familiares es un padre o apoderado. En general tiene poco manejo de tecnología, lee con dificultad la letra pequeña (vista corta) y desconfía si un texto es ambiguo o está mal escrito. Por eso registro, fichas, toasts, correos y WhatsApp deben:

- pedir un solo paso a la vez, con pocas palabras;
- usar texto grande y contrastado;
- decir con claridad qué ocurrió, con ortografía correcta, para no dejar duda.

El detalle visual está en [design-system.md](design-system.md). Cómo hablarle al padre está en [flujo-padre.md](flujo-padre.md).

### Campo, señal débil y cola

En el viaje la señal de internet es baja. Esa es la debilidad operativa: asignar alumnos, escanear pulseras y avisar a las familias tiene que ser rápido y automático, sin esperar a que responda WhatsApp o el correo.

Los envíos salen de la petición HTTP y quedan en cola. En el servidor de DigitalOcean, Supervisor mantiene `php artisan queue:work` en ejecución. El navegador guarda y sigue; el worker envía cuando el servidor tiene red. Sin ese proceso, los jobs se quedan en la tabla `jobs`.

Programar un aviso NFC usa esa misma cola: el job no se libera hasta la hora de Perú. `queue:work` lo toma solo, aunque el celular ya no tenga señal. El scheduler (`php artisan schedule:run` cada minuto) es solo el respaldo.

Aplica a trazabilidad, WhatsApp desde la ficha NFC, el modo NFC automático, bienvenida, vinculación, fichas completas y recuperación de contraseña. Ver [modulos/trazabilidad.md](modulos/trazabilidad.md), [modulos/pulseraNFC.md](modulos/pulseraNFC.md), [modulos/modos-nfc.md](modulos/modos-nfc.md) y [modulos/asignar-alumnos.md](modulos/asignar-alumnos.md).

## Tecnologías utilizadas

| Área | Tecnología |
| --- | --- |
| Backend | PHP 8.2 y Laravel 12 |
| Frontend | React 18, Inertia.js 2, Vite y Tailwind CSS |
| Base de datos | MySQL |
| Ubicación temporal | Redis mediante Predis |
| Mapas | Mapbox GL |
| Mensajería | WhatsApp json.pe y Twilio para notificaciones pendientes |
| Documentos | DomPDF para exportación de equipaje |
| Autenticación API | Laravel Sanctum en las rutas protegidas |
| Cola | `queue:work` bajo Supervisor en el servidor de DigitalOcean |

Para la estructura técnica, responsabilidades de carpetas y decisiones de seguridad vigentes, consultar [arquitectura.md](arquitectura.md) y [decisiones-tecnicas.md](decisiones-tecnicas.md).

## Actores y permisos

| Actor | Identificación | Acceso principal |
| --- | --- | --- |
| Padre o apoderado | `users.rol = 1` | Sus hijos, perfiles, viajes, equipaje e inscripción. |
| Administrador | `users.is_admin = true` | Operación completa, pulseras, seguimiento y mensajería. |
| Tour Coordinador (TC) | `users.rol = 3` | Sus subgrupos asignados y sus participantes. |
| Doctor | `users.rol = 4` | Sus grupos asignados y fichas de participantes. |
| Encargado | `users.rol = 5` | Solo sus subgrupos: asistencia del día, habitación, pulsera puesta y asistencia a actividades. |
| Visitante público | Sin sesión | Consulta limitada mediante Fichas NFC o DNI de equipaje. |
| Aplicación móvil | API `/api/v1` | Autenticación, ubicación, consultas de participantes, trazabilidad y notificaciones. |

## Flujo general del negocio

```mermaid
flowchart TB
    Admin[Administrador configura viaje]
    Paquete[Paquete]
    Grupo[Grupo]
    Subgrupo[Subgrupo]
    Padron[Padrón de preinscritos]
    Preasignacion[Preasignación de subgrupo y NFC]
    Registro[Padre vincula al hijo]
    Inscripcion[Inscripción]
    Asignacion[Asignación operativa]
    Operacion[Viaje en operación]
    Seguimiento[Trazabilidad y ubicación]
    Comunicacion[WhatsApp y notificaciones]

    Admin --> Paquete
    Paquete --> Grupo
    Grupo --> Subgrupo
    Grupo --> Padron
    Padron --> Preasignacion
    Preasignacion --> Registro
    Registro --> Inscripcion
    Preasignacion --> Asignacion
    Inscripcion --> Asignacion
    Subgrupo --> Asignacion
    Asignacion --> Operacion
    Operacion --> Seguimiento
    Seguimiento --> Comunicacion
```

1. El administrador crea paquetes turísticos, grupos y subgrupos, y asigna el doctor y el TC responsable.
2. El administrador carga la lista de participantes pre-inscritos por grupo, con tipo y número de documento, fecha de nacimiento y datos escolares.
3. El padre ingresa esos tres datos para buscar la pre-inscripción. Si el padrón no tiene fecha de nacimiento, igual coincide con el documento y se usa la fecha que indica el padre. Si existe una única coincidencia pendiente, revisa los datos enmascarados y confirma la vinculación.
4. Antes de la vinculación, el administrador puede preasignar subgrupo y pulsera NFC a la plaza pendiente. Esa plaza ya consume capacidad operativa.
5. Al confirmar, el sistema crea el hijo y la inscripción, hereda el subgrupo y transfiere la misma pulsera del participante al hijo. Si no hubo preasignación, ambos pueden asignarse después.
6. En **Asignar alumnos**, el administrador busca en el padrón por DNI o nombre y confirma subgrupo y pulsera en una sola operación. La pulsera se elige con un select buscador (nombre o token). Detalle en [modulos/asignar-alumnos.md](modulos/asignar-alumnos.md).
7. Durante el viaje se administran equipaje, ubicación y trazabilidad.
8. Los eventos relevantes generan mensajes WhatsApp o notificaciones según el módulo.

## Flujo del padre o apoderado

### Registro y acceso

1. El visitante accede a `GET /register` e ingresa un código existente de grupo; `POST /register/verify-group` guarda temporalmente el ID del grupo en sesión.
2. Con esa sesión habilitada, el usuario completa el paso 1 de `GET /register`. Al pulsar **Continuar**, `POST /register/check-step-1` valida formato y unicidad de correo, documento y teléfono sin crear la cuenta. Si alguno ya existe, el padre se queda en el paso 1 con el mensaje de campo ya registrado.
3. En el paso 2, `POST /register` vuelve a validar esos datos, crea el registro en `users`, cifra la contraseña y lo inicia en sesión; el ID temporal del grupo se elimina y no se persiste en el usuario.
4. El sistema dispara el correo de bienvenida mediante un job y procura enviar un WhatsApp de bienvenida por json.pe, saludando por el primer nombre y pidiendo continuar en la misma pantalla para vincular al hijo. Si WhatsApp falla, el usuario se conserva.
5. Redirige a `/` con `registrar_hijo=1` y un flash `registration_toast`; en Welcome aparece un toast SweetAlert2 tras la transición (incluye mención de promociones si aceptó marketing).
6. En accesos posteriores, el padre inicia sesión en `/login` y llega a la pantalla principal (`/`) solo si su cuenta conserva `estado = true`; una cuenta desactivada no puede autenticarse.
7. `GET /login`, registro y recuperación usan middleware `guest`: si la sesión ya existe, Laravel redirige al destino del rol (admin → `/dashboard`, TC → `/dashboard-tc`, doctor → `/dashboard-doctor`, padre → `/`). El `POST /login` no usa `guest`, para que un formulario restaurado con **Atrás** pueda autenticar a otro usuario.
8. Las páginas privadas usan `auth`. Tras cerrar sesión (`POST /logout`) se invalida la sesión y se fuerza una recarga completa hacia `/login`.
9. Las respuestas web envían `Cache-Control: no-store` para que el botón **Atrás** no muestre login ni pantallas privadas desde la caché del navegador.

Como alternativa a la contraseña, desde `/login` el usuario puede solicitar un código de 6 dígitos:

1. Ingresa su correo y el sistema muestra los destinos disponibles enmascarados.
2. Elige correo o WhatsApp; el código anterior se reemplaza y el nuevo vence en 5 minutos.
3. Puede verificarlo hasta 5 veces. Un acierto consume el código, regenera la sesión y aplica la redirección habitual por rol.
4. Debe esperar 60 segundos para reenviar. Los resultados se presentan con el toast unificado.

El OTP es exclusivo de la sesión web y no modifica el login de la API móvil.

La documentación detallada de ese envío está en [modulos/whatsapp-registro.md](modulos/whatsapp-registro.md).

### Soporte por WhatsApp (botón flotante)

Un botón flotante permanece visible en todas las pantallas Inertia (login, registro, fichas públicas NFC y sesión autenticada). Abre el chat de soporte en `https://wa.me/{número}` con un mensaje inicial. El número se configura con `WHATSAPP_CONTACT_PHONE` (solo dígitos, con código de país). Si la variable está vacía, el botón no se muestra.

### Recuperación de contraseña

1. Desde `/login`, el usuario elige **Olvidé mi contraseña** y abre `/forgot-password`.
2. Ingresa el correo de su cuenta; el sistema valida el formato y, si el usuario existe, genera un token en `password_reset_tokens`.
3. Se envía un correo con plantilla propia (`emails.reset-password`) y, si el usuario tiene teléfono, se encola un WhatsApp con el mismo enlace de restablecimiento.
4. El enlace abre `/reset-password/{token}` con el correo precargado; el usuario define una nueva contraseña (mínimo 8 caracteres, mayúscula y número).
5. Tras guardar, redirige a `/login` con mensaje de confirmación; **no** inicia sesión automáticamente.

El detalle de rutas, validaciones, jobs y limitaciones está en [modulos/recuperacion-contrasena.md](modulos/recuperacion-contrasena.md).

### Gestión del hijo y sus fichas

1. Desde la pantalla principal, el padre abre “Vincular hijo” e ingresa tipo de documento, número y fecha de nacimiento.
2. El sistema consulta pre-inscripciones pendientes del mismo documento. La fecha debe coincidir, salvo que el padrón la tenga vacía: en ese caso se acepta la que ingresa el padre. El padre no puede crear hijos manualmente.
3. El resultado se comunica con el toast unificado: coincidencia única (éxito), sin coincidencia (error), varias coincidencias (error a soporte) o ya vinculado (advertencia).
4. Si la coincidencia es única, confirma los datos del alumno y el sistema crea el hijo y su inscripción.
5. Se encolan `SendHijoRegistradoEmailJob` (correo) y `SendHijoVinculacionWhatsAppJob` (WhatsApp al `users.phone`, con el primer nombre del padre y el nombre del hijo); el enlace de ambos usa `APP_URL`. Ni el correo ni WhatsApp bloquean la vinculación si fallan.
6. Abre `/perfil/hijo/{hijo}` para completar o actualizar los datos personales. El celular del estudiante es opcional; si se escribe, se guarda con código de país (igual que el familiar de aviso) para poder enviarle WhatsApp más adelante. Si el grupo de inscripción tiene `ver_fichas` activo, también completa la ficha de salud y la ficha nutricional. Si el grupo tiene las fichas desactivadas, esas dos fichas no se muestran ni se pueden guardar.
7. Al guardar una ficha (datos personales, contactos con familiar de aviso, salud o nutrición), redirige a `/?tab=datos&hijo={id}` (Welcome, pestaña de formularios) con un flash `ficha_toast`. Welcome muestra el aviso de que esa ficha quedó guardada correctamente. Si las fichas requeridas y el equipaje exigido por el viaje quedan completos por primera vez (Full Day no requiere equipaje), se encolan `SendFichasCompletasEmailJob` y `SendFichasCompletasWhatsAppJob` al padre (`users.email` / `users.phone`). El WhatsApp adjunta un PDF con las tres fichas (datos personales, médica y nutricional), generado en memoria y enviado en Base64; si el PDF o el envío de archivo fallan, igual se manda el texto. Un re-guardado posterior no vuelve a avisar. Ni el correo ni WhatsApp bloquean el guardado si fallan. Si el perfil se guarda sin familiar de aviso, permanece en el formulario.
8. En datos personales puede registrar hasta **2 contactos de emergencia extra** (abuela, tía, etc.), distintos del padre logueado. El padre y el extra con opt-in reciben los partes de trazabilidad **cuando el viaje esté en curso**, no al guardar la ficha. El extra no necesita cuenta. Su teléfono se guarda con código de país, igual que en el registro, para que WhatsApp de trazabilidad llegue al número correcto.
9. El sistema calcula y muestra porcentajes de completitud de perfil, salud y nutrición, usados también por los paneles TC y doctor.
10. Si hay una autorización publicada de su grupo, el inicio muestra una tarjeta arriba de las fichas. No altera el conteo de fichas. El padre lee el texto de esa versión (con negrita y títulos, si los tiene), elige sí o no y lo confirma con un código distinto al de login. Si la autorización es para eliminar la cuenta, al confirmar con el código se borra la cuenta y los hijos vinculados, se cierra la sesión y, en esa misma petición, se avisa por WhatsApp y por correo. El login muestra un SweetAlert2 centrado, no un toast. El detalle está en [modulos/autorizaciones.md](modulos/autorizaciones.md).

Un padre solo puede consultar y modificar hijos asociados a su usuario, salvo los administradores.

### Inscripción a un viaje

1. El colegio o administrador carga al participante con su paquete y grupo.
2. El padre autenticado encuentra la pre-inscripción por documento y fecha de nacimiento (si el padrón no tiene fecha, se usa la que él ingresa).
3. Al confirmar la coincidencia, el sistema crea al hijo y su `inscripcion` en el grupo preasignado.
4. El padre no selecciona subgrupo. Si el administrador ya lo preasignó, la inscripción lo hereda; en caso contrario puede asignarse después.

La vinculación usa `/hijos/buscar-preinscripcion` y `/hijos/vincular-preinscripcion`. El administrador también puede gestionar inscripciones desde el CRUD de `inscripciones`.

### Viajes, equipaje y ubicación

- **Mis viajes:** `/mis-viajes` lista los grupos donde están inscritos los hijos del padre. Los documentos del grupo se descargan como PDF desde el servidor (`/mis-viajes/{grupo}/documentos/{documento}/descargar`), no como enlaces externos.
- **Equipaje:** `/equipaje` permite registrar piezas por hijo, adjuntar información y exportar el listado a PDF. El registro puede notificar por WhatsApp.
- **Ubicación:** la pantalla principal consulta la última posición disponible del hijo mediante `/hijo-location/{hijo}/last`.

## Flujo del administrador

### Configuración del viaje

1. Gestiona paquetes turísticos en `paquetes`.
2. Crea grupos con fechas, capacidad, código, documentos PDF (archivo subido, no un enlace), doctor responsable y el acceso a fichas médicas y nutricionales (`ver_fichas`). Esa palanca aplica a todos los hijos inscritos en el grupo. Los PDF se guardan en storage privado y el padre los descarga desde Mis viajes.
3. Crea subgrupos dentro de cada grupo, indica capacidad (la suma de los subgrupos no puede superar la del grupo), encargados y TC responsable. Desde el detalle del grupo, “ver inscripciones” abre el subgrupo y el botón de volver regresa a esa misma pantalla.
4. Asigna a los subgrupos tanto plazas pendientes del padrón como inscripciones vinculadas, respetando la capacidad operativa conjunta.
5. Define y ordena recorridos de paquete cuando corresponde.
6. Gestiona usuarios, hijos e inscripciones.

### Operación y seguimiento

- Administra el inventario de pulseras NFC y puede asignarlas a preinscritos pendientes o hijos vinculados. Desde el mismo inventario exporta a Excel las fichas del filtro activo: número de orden, nombre físico, destinatario, documento, grupo, subgrupo, estado, token y link público.
- Usa **Asignar alumnos** para confirmar subgrupo, pulsera de alumno y una etiqueta de bodega desde el padrón. Elige las pulseras filtrando por nombre o token; las solicitudes se revalidan al guardar para evitar asignaciones concurrentes. Ver [modulos/asignar-alumnos.md](modulos/asignar-alumnos.md).
- Consulta historial de geolocalización por grupo.
- Selecciona subgrupos con viaje activo para enviar mensajes de trazabilidad (el texto se elige del itinerario del grupo por fecha).
- Puede enviar un aviso al celular de los alumnos del subgrupo. El texto se elige del cronograma del grupo (fecha y hora) o se escribe a mano. No usa el itinerario de los padres, no lleva plantilla fija ni captura GPS.
- Puede enviar mensajes masivos a padres filtrados por grupo.
- Crea autorizaciones por grupo. Publicar abre una respuesta pendiente por alumno. El WhatsApp de aviso sale con el botón **Avisar por WhatsApp**, no al publicar. El tablero muestra quién autorizó, quién no y quién no respondió. También puede pedir eliminar la cuenta: en ese caso el padre solo deja un mensaje de aceptación y el tablero cuenta quién aceptó y quién sigue pendiente. Cambiar el texto publicado abre una versión nueva. Ver [modulos/autorizaciones.md](modulos/autorizaciones.md).
- Consulta las notificaciones compartidas en la interfaz administrativa.

### Trazabilidad

```mermaid
flowchart LR
    Admin[Administrador]
    Subgrupo[Subgrupo activo]
    Formulario[Itinerario, mensaje y coordenadas]
    Padres[Padres de participantes asignados]
    WhatsApp[WhatsApp json.pe]
    Registros[Trazabilidad y notificaciones]

    Admin --> Subgrupo
    Subgrupo --> Formulario
    Formulario --> Padres
    Padres --> WhatsApp
    Formulario --> Registros
```

El administrador elige un subgrupo activo, selecciona un mensaje del itinerario del grupo (según la fecha) o redacta uno con ubicación, y lo confirma. El POST registra un evento de trazabilidad por hijo y **encola** un WhatsApp por destinatario (padre y contactos de emergencia con opt-in, sin repetir teléfono). json.pe no se llama dentro de la petición HTTP: en campo la señal es baja y, con un subgrupo grande, nginx cortaría con 504. Supervisor en DigitalOcean procesa la cola con `queue:work`. Cada job crea una `notificacion` en estado enviado o fallo.

El canal **Mensajes a alumnos** usa el mismo patrón de cola, pero escribe a `hijos.celular`. El texto sale del cronograma del grupo o se redacta en el momento, y solo reemplaza `{padre}`, `{hijo}`, `{grupo}`, `{subgrupo}`, `{hora}` y `{mapa}`. No crea trazabilidad ni exige GPS. Ver [modulos/mensajes-alumnos.md](modulos/mensajes-alumnos.md).

La descripción completa, reglas y rutas se mantiene en [modulos/trazabilidad.md](modulos/trazabilidad.md).

## Flujo del Tour Coordinador

1. Inicia sesión y accede a `/dashboard-tc`.
2. El sistema lista únicamente los subgrupos donde `tc_id` coincide con el usuario autenticado.
3. El TC abre el detalle de un subgrupo para consultar los participantes asignados, avance de fichas y conteo de equipaje.

El TC no dispone del panel administrativo general ni de acceso a subgrupos ajenos.

## Flujo del encargado

El encargado es una cuenta propia (`users.rol = 5`), distinta de la del padre. Suele ser un padre que apoya en el bus. Solo ve los subgrupos donde `subgrupos.encargado_id` es su usuario y el subgrupo está activo.

La pantalla en uso es `EncargadoLogisticsV3`, montada desde `EncargadoDashboard/Index.jsx`. Marca si el alumno vino hoy, anota la habitación, confirma si trae la pulsera puesta y registra asistencia a cada actividad del itinerario. No asigna pulseras, no configura GPS, no envía WhatsApp y no abre fichas médicas.

Detalle técnico: [flujo-encargado.md](flujo-encargado.md). Guía para entregarle al encargado: [tutorial-encargado.md](tutorial-encargado.md).

## Flujo del doctor

1. Inicia sesión y accede a `/dashboard-doctor`.
2. Ve los grupos donde fue asignado como doctor.
3. Puede abrir un grupo y luego la ficha de un participante.
4. La información de salud y nutrición está disponible dentro del alcance de sus grupos asignados.
5. Desde el grupo abre cada alumno (datos, salud y nutrición) y, en el viaje, escanea la pulsera con la sesión abierta. Guía para enviarle: [flujo-doctor.md](flujo-doctor.md).

## Flujos públicos

### Fichas NFC

1. Una persona escanea una pulsera y abre `GET /ficha/{token}` (token hex de 32 caracteres).
2. El sistema valida que la pulsera esté asignada (`estado = Asignada`) a un hijo, un preinscrito o un equipaje según el tipo.
3. **Alumno** (`/ficha/{token}`): un visitante sin sesión ve datos básicos, contactos de emergencia y datos del viaje. Una sesión autenticada puede ver salud; administrador, rol 2 o doctor pueden ver también nutrición.
4. **Maleta** (`/ficha/maleta/{token}`): muestra al dueño, el viaje y, si el padre ya registró la pieza, los datos del equipaje. Funciona aunque aún no haya fotos.
5. En ficha de alumno, el visitante puede enviar `POST /ficha/{token}/asistencia`. El sistema crea una `notificacion` con estado `pendiente`.
6. En la ficha del alumno y en la de la maleta, un administrador, un TC o un doctor autenticado puede enviar `POST /ficha/{token}/whatsapp` al padre y al contacto de emergencia. Elige un mensaje del itinerario del grupo (por fecha). El tipo `seguimiento` exige el enlace del mapa y usa la plantilla fija (hija, hijo o hijo(a) según el género guardado). Los otros tipos envían el texto del itinerario y reemplazan los huecos; el mapa solo hace falta si el texto lo incluye. El POST encola `SendTrazabilidadWhatsAppJob`. json.pe no corre en esa petición: `queue:work` envía y registra cada aviso en `notificaciones`. El limiter `ficha-whatsapp` permite 90 envíos/min por usuario autenticado (recorrer un bus) y 5/min por IP anónima.
7. Si hay un aviso del itinerario activo en el subgrupo del alumno, administrador o TC no necesitan ese botón. Abrir la ficha del alumno o la maleta encola ese aviso al titular y al primer contacto, una vez por evento, alumno, grupo y día. Ambas fichas muestran el resultado inmediato. Un doctor, padre o visitante no dispara ese envío automático. Detalle en [modulos/modos-nfc.md](modulos/modos-nfc.md).

La asistencia se registra en la base de datos. Su entrega posterior depende del procesamiento de notificaciones pendientes configurado con Twilio. Detalle en [modulos/pulseraNFC.md](modulos/pulseraNFC.md).

### Consulta pública de equipaje

La ruta `GET /tag/{dni_hijo}` muestra el equipaje asociado a un hijo por su DNI. Es un flujo público diferente del acceso por token de pulsera.

## Flujo de geolocalización

```mermaid
flowchart LR
    Mobile[Aplicación móvil]
    Api[POST API geolocalización]
    Redis["Redis: última ubicación"]
    Job["Job diario 03:00"]
    MySQL["MySQL: historial"]
    Web[Panel y consultas web]

    Mobile --> Api
    Api --> Redis
    Redis --> Job
    Job --> MySQL
    GPS[Enlace GPS del subgrupo] --> Web
    MySQL --> Web
```

1. La aplicación móvil envía una posición a la API de geolocalización.
2. `GeolocalizacionRedisService` guarda la última posición de cada hijo en Redis durante 10 minutos.
3. El job `MigrateGeolocalizacionToDatabase` se ejecuta diariamente a las 03:00, zona `America/Lima`, y persiste el historial en MySQL.
4. El mapa familiar muestra el enlace GPS del subgrupo. El endpoint web de última coordenada usa el dispositivo del grupo mediante GpsService; historial y estadísticas consultan geolocalizacion.

La ubicación temporal en Redis y los eventos de `trazabilidad` son fuentes distintas: trazabilidad registra comunicaciones con padres, mientras geolocalización conserva posiciones.

## API móvil

Las rutas se agrupan bajo `/api/v1/endpoint`:

| Recurso | Operaciones |
| --- | --- |
| Autenticación | Login de padre y login de hijo por documento y contraseña de hijo. |
| Hijos | Listar, ver detalle y buscar por DNI. |
| Geolocalización | Publicar ubicación y consultar historial. |
| Ubicación de hijo | Última posición, historial y estadísticas. |
| Trazabilidad | Listado y detalle de eventos. |
| Notificaciones | Consulta por DNI de usuario. |

Las rutas posteriores al login están declaradas con `auth:sanctum`.

## Entidades principales

| Entidad | Responsabilidad |
| --- | --- |
| `users` | Padres, administradores, TC y doctores. |
| `hijos` | Participantes registrados por un padre. |
| `contactos_emergencia` | Familiares del hijo que pueden recibir avisos del viaje sin tener cuenta. |
| `paquetes`, `grupos`, `subgrupos` | Estructura operativa del viaje. |
| `inscripciones` | Vínculo entre participante, apoderado, paquete y grupo; `subgrupo_id` es una asignación operativa opcional. |
| `salud_fichas`, `nutricion_fichas` | Información de salud y alimentación del hijo. |
| `equipajes` | Piezas de equipaje por participante. |
| `pulseras_nfc` | Inventario, token, estado y asignación al hijo. |
| `trazabilidad` | Eventos de comunicación y GPS por participante. |
| `geolocalizacion` | Historial de ubicaciones persistidas. |
| `notificaciones` | Solicitudes o resultados de comunicación. |
| `recorrido_paquetes` | Itinerario ordenado de un paquete. |

## Integraciones externas

| Integración | Uso actual |
| --- | --- |
| WhatsApp json.pe | Registro, inscripción, fichas del hijo completas (texto y PDF por `POST /send/media`), equipaje, trazabilidad, ficha pública NFC (misma plantilla de seguimiento) y mensajes masivos. Requiere `WHATSAPP_API_URL`, `WHATSAPP_MEDIA_API_URL` y `WHATSAPP_TOKEN`. |
| WhatsApp de soporte (wa.me) | Botón flotante en toda la intranet. Requiere `WHATSAPP_CONTACT_PHONE`. |
| Twilio WhatsApp | Comando de procesamiento de notificaciones pendientes, incluidas solicitudes NFC. |
| Mapbox | Mapas, geocodificación, rutas y distancias. Requiere `MAPBOX_ACCESS_TOKEN`. |
| Laravel Mail | Correos de bienvenida, vinculación, fichas completas y recuperación de contraseña; depende de SMTP operativo. Ver [modulos/recuperacion-contrasena.md](modulos/recuperacion-contrasena.md). |
| DomPDF | Exportación de equipaje y PDF de las 3 fichas que se adjunta al WhatsApp. |

## Limitaciones conocidas

Estas observaciones reflejan el código actual y ayudan a evitar que la documentación describa funciones como completamente operativas cuando requieren corrección:

- El método `show` del CRUD admin de inscripciones referencia `Inscripciones/Show`, pantalla que no está presente actualmente.
- `MisViajesController@index` usa `MisViajes.jsx`; `show` verifica acceso y redirige al listado. Ver [Mis viajes](modulos/mis-viajes.md).
- El login de la API genera tokens de prueba manualmente y no tokens personales de Sanctum; por tanto, no se debe asumir que autentican correctamente las rutas `auth:sanctum`.
- El login de hijo compara `password_hijo` como texto plano y requiere fortalecimiento de seguridad.
- El correo y la verificación de email requieren validación operativa de SMTP y del contrato `verified`.
- Las tablas con prefijo `g_` pertenecen a un módulo de gimnasio sin uso activo en las rutas y controladores de este sistema.

## Pendientes de documentación operativa

- Definir la política de respaldos, restauración y responsables.
- Completar el diccionario de datos y un DER detallado a partir de las migraciones.
- Documentar los campos clínicos y nutricionales en un módulo específico.
- Mantener el [índice de módulos](modulos/README.md) al cambiar rutas, permisos o reglas de negocio.

## Herramientas operativas actuales

1. [Importar alumnos](modulos/importacion-alumnos.md) mediante Excel/CSV y preparar el padrón. La autoasignación masiva de pulseras requiere stock completo.
2. [Asignar alumnos](modulos/asignar-alumnos.md) dentro del inventario NFC: subgrupo, pulsera y una etiqueta de bodega.
3. [Grabar NFC](modulos/grabador-nfc.md) individualmente o por lote filtrado; acercar cada chip para escribir su URL.
4. Preparar [itinerario y cronograma](modulos/itinerario-cronograma.md). [Modos NFC](modulos/modos-nfc.md) activa avisos del itinerario por subgrupo.
5. Configurar [GPS rápido](modulos/gps-rapido.md) o [visores GPS](modulos/visores-gps.md): alumno usa subgrupo y equipaje usa grupo.
6. Consultar [Monitoreo](modulos/monitoreo.md) para presencia diaria, salud, equipaje y estado de comunicaciones del subgrupo.
7. Crear o cancelar [Avisos programados](modulos/avisos-programados.md); requieren scheduler y worker.

El formulario familiar de [equipaje](modulos/equipaje.md) admite la cabina y la bodega que el grupo tenga configuradas, en el mismo envío, con foto, descripción, estado, comprobante cuando corresponda y conformidad. La exportación exige confirmar el resumen.
