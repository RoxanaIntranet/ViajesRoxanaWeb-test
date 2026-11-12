# Arquitectura del sistema

## Propósito y alcance

Viajes Roxana es una intranet para la gestión de viajes escolares. Centraliza la operación de paquetes, grupos, subgrupos e inscripciones, y permite a padres, coordinadores y médicos acceder a información acorde con su rol. También ofrece consultas públicas controladas mediante pulseras NFC y una API para la aplicación móvil.

El sistema es un **monolito Laravel**: el backend y la interfaz web se despliegan como una sola aplicación en un servidor de DigitalOcean. La interfaz no es Blade tradicional; Laravel entrega páginas de **Inertia.js** que React renderiza en el navegador.

En ese servidor, Supervisor mantiene `php artisan queue:work`. La operación en campo tiene señal de internet baja; correo y WhatsApp se encolan para que el navegador no espere a la red externa. El contexto de uso (padres y campo) está en [flujo-sistema.md](flujo-sistema.md).

## Diagrama de capas

```mermaid
flowchart TB
    Browser[Navegador]
    React[React 18 + Inertia.js]
    WebRoutes[Rutas web]
    ApiRoutes[API v1]
    Controllers[Controladores Laravel]
    Services[Servicios y jobs]
    Models[Modelos Eloquent]
    MySQL[(MySQL)]
    Redis[(Redis)]
    WhatsApp[json.pe y Twilio]
    Mapbox[Mapbox]
    Mail[Laravel Mail]
    Pdf[DomPDF]

    Browser --> React
    React --> WebRoutes
    Browser --> ApiRoutes
    WebRoutes --> Controllers
    ApiRoutes --> Controllers
    Controllers --> Services
    Controllers --> Models
    Services --> Models
    Models --> MySQL
    Services --> Redis
    Services --> WhatsApp
    Controllers --> Mapbox
    Services --> Mail
    Controllers --> Pdf
```

## Tecnologías activas

| Capa | Tecnología |
| --- | --- |
| Backend | PHP 8.2 y Laravel 12 |
| Interfaz web | Inertia.js 2, React 18, Vite y Tailwind CSS |
| Persistencia | MySQL mediante Eloquent |
| Ubicación temporal | Redis mediante Predis |
| Autenticación web | Laravel Breeze con sesión |
| API móvil | Rutas Laravel bajo `/api/v1` y middleware `auth:sanctum` |
| Mapas | Mapbox GL y proxy interno `MapboxController` |
| Mensajería | WhatsApp json.pe; Twilio para el comando de notificaciones pendientes |
| Cola | `queue:work` supervisado en DigitalOcean (`QUEUE_CONNECTION=database` o redis) |
| Documentos | DomPDF para exportar equipaje |

## Organización del código

| Ubicación | Responsabilidad |
| --- | --- |
| `app/Http/Controllers` | Orquesta las solicitudes web, Inertia y endpoints JSON. |
| `app/Http/Controllers/Api` | Expone los recursos consumidos por la app móvil. |
| `app/Actions` | Centraliza operaciones de negocio transaccionales, como subgrupos, pulseras y vinculación. |
| `app/Models` | Modelos Eloquent y relaciones del dominio. |
| `app/Services` | Integraciones y lógica reutilizable, como WhatsApp y Redis. |
| `app/Jobs` | Procesos asíncronos de correo y migración de ubicaciones. |
| `resources/js/Pages` | Pantallas React resueltas por Inertia. |
| `routes/web.php` | Interfaz web, rutas públicas y endpoints JSON internos. |
| `routes/api.php` | API móvil versionada. |
| `database/migrations` | Evolución del esquema de datos. |

## Comunicación entre interfaz y backend

### Inertia para la aplicación web

La mayoría de pantallas usan `useForm` o `router` de Inertia. El navegador envía una solicitud a una ruta web, el controlador valida y persiste la información, y devuelve `Inertia::render()` o una redirección. React recibe las propiedades resultantes y actualiza la pantalla sin construir una API REST separada para cada CRUD.

Trazabilidad y Mensajes a alumnos comparten el selector visual de subgrupos y los componentes de huecos. Sus reglas permanecen separadas: Trazabilidad elige textos del itinerario del grupo, registra GPS y escribe a la familia. Mensajes a alumnos elige textos del cronograma del mismo grupo, escribe a `hijos.celular` y solo registra el resultado del envío en `notificaciones`.

### JSON para operaciones puntuales

Se usan respuestas JSON cuando la pantalla necesita datos sin navegar:

- `api/mapbox/*`: token, geocodificación, rutas y distancias de Mapbox.
- `hijo-location/*`: última posición, historial, métricas y simulación de ubicación.
- `geolocalizacion/{grupo}/history`: historial usado por el panel administrativo.
- `send-message/bulk/users-by-groups`: selección de destinatarios para mensajería masiva.
- `ficha/{token}/asistencia`: registro público de una solicitud de asistencia NFC.

## Dominio y relaciones principales

```mermaid
erDiagram
    USER ||--o{ HIJO : registra
    USER ||--o{ INSCRIPCION : apodera
    USER ||--o{ SUBGRUPO : coordina
    USER ||--o{ GRUPO : atiende_como_doctor
    PAQUETE ||--o{ GRUPO : contiene
    PAQUETE ||--o{ RECORRIDO_PAQUETE : define
    GRUPO ||--o{ SUBGRUPO : divide
    GRUPO ||--o{ INSCRIPCION : inscribe
    HIJO ||--o{ INSCRIPCION : participa
    SUBGRUPO o|--o{ INSCRIPCION : asigna_operativamente
    HIJO ||--o{ EQUIPAJE : registra
    HIJO ||--|| SALUD_FICHA : tiene
    HIJO ||--|| NUTRICION_FICHA : tiene
    HIJO ||--o{ PULSERA_NFC : usa
    HIJO ||--o{ TRAZABILIDAD : recibe_eventos
    HIJO ||--o{ GEOLOCALIZACION : genera_historial
    HIJO ||--o{ NOTIFICACION : origina
    HIJO ||--o{ CONTACTO_EMERGENCIA : registra
    GRUPO ||--o{ GRUPO_ITINERARIO : avisa_a_padres
    GRUPO ||--o{ GRUPO_CRONOGRAMA : avisa_a_alumnos
    GRUPO ||--o{ TRAZABILIDAD : contextualiza
    SUBGRUPO ||--o{ TRAZABILIDAD : contextualiza
```

Las entidades activas principales son `User`, `LoginOtp`, `Hijo`, `ContactoEmergencia`, `Paquete`, `Grupo`, `GrupoItinerario`, `GrupoCronograma`, `Subgrupo`, `Inscripcion`, `RecorridoPaquete`, `Equipaje`, `SaludFicha`, `NutricionFicha`, `PulseraNfc`, `Trazabilidad`, `Geolocalizacion`, `Notificacion`, `Autorizacion`, `AutorizacionVersion` y `AutorizacionRespuesta`. La autorización guarda, por versión, el texto que el padre leyó (con negrita y títulos ya limpiados) y su respuesta. Detalle en [modulos/autorizaciones.md](modulos/autorizaciones.md).

Los padres no tienen una tabla propia: son registros de `users` con `rol = 1`. `participantes` representa la plaza cargada por el colegio y puede recibir `subgrupo_id` y pulsera antes de tener apoderado. Cada inscripción vincula al hijo, su apoderado, paquete y grupo. Al confirmar una pre-inscripción, `Participante::datosParaHijo()` copia los datos escolares al hijo, la inscripción hereda `subgrupo_id` y la pulsera cambia de `participante_id` a `hijo_id` sin modificar el token. La capacidad operativa cuenta inscripciones vinculadas más participantes pendientes, evitando contar dos veces una plaza recién vinculada.

Las acciones `AssignSubgrupo`, `AssignPulseraAlumno`, `AssignPulseraMaleta` y `VincularPreinscripcion` concentran validaciones, transacciones y bloqueos de filas. Los controladores solo validan la solicitud, autorizan y delegan; así todas las pantallas aplican las mismas reglas y se reducen condiciones de carrera.

El acceso a las fichas de salud y nutrición lo define `grupos.ver_fichas`. Si el grupo lo tiene desactivado, el perfil del hijo inscrito no muestra esas fichas. Un hijo las ve si al menos uno de sus grupos de inscripción las tiene activas.

## Identidad y autorización

La web usa sesión de Laravel. `GET /login`, registro y recuperación están en `guest`; el `POST /login` no, para poder cambiar de cuenta si el formulario reaparece con sesión activa. El resto de la intranet usa `auth`. Un usuario ya autenticado que abre `/login` (GET) no ve el formulario: `guest` lo envía a su destino por rol mediante `PostLoginRedirector::homeFor()`. Tras el login, el cliente sustituye `/login` en el historial; tras el logout, `Inertia::location` recarga el navegador. `PreventBrowserCache` añade `Cache-Control: no-store` a las respuestas web.

`HandleInertiaRequests` comparte `auth`, `flash`, `notificaciones` y `whatsapp_contact_phone` (número sanitizado para el botón flotante de soporte). El botón se monta una sola vez en `resources/js/app.jsx`, fuera de cada layout, para que aparezca con o sin sesión.

Las rutas administrativas y los paneles especializados combinan `auth` con middlewares propios:

| Rol | Identificación | Middleware | Alcance principal |
| --- | --- | --- | --- |
| Padre | `rol = 1` | `auth` | Hijos propios, perfiles, viajes, equipaje e inscripciones. |
| Administrador | `is_admin = true` | `admin` | Gestión operativa completa y mensajería. |
| Tour Coordinador | `rol = 3` | `tc` | Subgrupos asignados por `subgrupos.tc_id`. |
| Doctor | `rol = 4` | `doctor` | Grupos asignados por `grupos.doctor_id`. |

Los controladores aplican validaciones de pertenencia para recursos sensibles. Por ejemplo, un padre solo puede consultar su hijo y el dashboard de TC o doctor comprueba que el recurso esté asignado al usuario autenticado.

La ficha pública NFC (`/ficha/{token}`) limita los datos por nivel de acceso: un visitante ve identificación y contactos de emergencia; una sesión autenticada puede ver salud; la información nutricional solo se expone a administrador, rol 2 o doctor. Un TC, un doctor o un admin puede encolar WhatsApp a la familia desde la ficha del alumno o de la maleta, con el itinerario del grupo y el mismo armado de mensaje que trazabilidad. El POST no espera a json.pe. Detalle en [modulos/pulseraNFC.md](modulos/pulseraNFC.md).

El alta de un apoderado requiere antes un código existente de `grupos.codigo`. Tras validarlo, Laravel guarda `registration_group_id` exclusivamente en la sesión del visitante. `RegisteredUserController` comprueba esa sesión antes de mostrar el wizard y antes de crear el usuario; al finalizar elimina la clave, sin persistir el grupo en `users`.

La recuperación de contraseña web usa el broker estándar de Laravel (`password_reset_tokens`), notificación personalizada por correo y, si el usuario tiene teléfono, un job de WhatsApp con el mismo enlace. Detalle funcional en [modulos/recuperacion-contrasena.md](modulos/recuperacion-contrasena.md).

El login web también admite un OTP de 6 dígitos por correo o WhatsApp. `login_otps` conserva un solo hash por usuario activo, con expiración de 5 minutos y máximo 5 intentos; un reenvío reemplaza el código anterior. La selección del usuario se mantiene temporalmente en sesión y la verificación correcta usa el mismo guard `web`, regeneración de sesión y redirección por rol que el acceso con contraseña. Este flujo no modifica la autenticación de la API móvil.

## Ubicación y trazabilidad

La aplicación móvil publica ubicación en la API. `GeolocalizacionRedisService` guarda la última posición por hijo en Redis durante 10 minutos. El job `MigrateGeolocalizacionToDatabase`, programado a las 03:00 en `America/Lima`, persiste el historial en MySQL y limita los registros conservados.

La trazabilidad es un flujo independiente: el administrador selecciona un subgrupo activo, elige un mensaje del itinerario del grupo (según la fecha) o redacta uno con coordenadas, y el sistema registra eventos de `trazabilidad` por hijo, notificaciones y mensajes WhatsApp al padre y a un contacto adicional habilitado, priorizando el principal.

El cronograma del grupo (`grupo_cronogramas`) guarda los avisos de actividad por fecha y hora. Mensajes a alumnos los ofrece en un select compartido por todos los subgrupos de ese grupo. El envío lo confirma el coordinador y no avisa a los padres.

El acceso **Asignar alumnos** (`/check-in`) redirige al inventario NFC (`?assign=1`), donde se busca en el padrón por DNI o nombre y permite confirmar subgrupo y pulsera en una transacción. La pulsera se elige con un select buscador por nombre o token (`PulseraTypeahead`). Funciona tanto antes como después de la vinculación familiar.

## Servicios, jobs e integraciones

| Componente | Función |
| --- | --- |
| `WhatsAppService` | Centraliza mensajes de bienvenida, vinculación de hijo, fichas completas (texto y PDF), restablecer contraseña, OTP de login, inscripción, equipaje, trazabilidad, ficha NFC (misma plantilla de seguimiento) y envíos masivos a través de json.pe. |
| `LoginOtpService` | Genera, cifra, entrega y verifica códigos temporales de acceso por correo o WhatsApp. |
| `PostLoginRedirector` | Mantiene una sola regla de redirección por rol para login con contraseña y OTP. |
| `GeolocalizacionRedisService` | Mantiene la última ubicación temporal y su vigencia. |
| `SendWelcomeEmailJob` | Envía correo de bienvenida tras registrar un usuario. |
| `SendHijoRegistradoEmailJob` | Envía el correo de vinculación de hijo (`emails.hijo-vinculacion`). |
| `SendHijoVinculacionWhatsAppJob` | Envía WhatsApp de vinculación al teléfono del padre. |
| `SendFichasCompletasEmailJob` | Envía el correo al completar las 3 fichas del hijo (`emails.fichas-completas`). |
| `SendTrazabilidadWhatsAppJob` | Envía el WhatsApp de seguimiento por destinatario fuera del POST HTTP. Lo usan trazabilidad y la ficha NFC (`contexto` `ficha-publica-nfc`). En DigitalOcean lo procesa `queue:work` bajo Supervisor. |
| `FichasCompletasPdf` | Arma en memoria el PDF de datos personales, ficha médica y ficha nutricional. | 
| `AutorizacionService` | Publica autorizaciones, congela cada versión del texto y registra el sí o el no del padre. |
| `AutorizacionPdf` | Guarda el comprobante en el disco privado y lo adjunta al WhatsApp. |
| `SendFichasCompletasWhatsAppJob` | Envía al padre el WhatsApp de fichas completas con ese PDF. Si el archivo no sale, envía solo el texto. |
| `MigrateGeolocalizacionToDatabase` | Migra periódicamente ubicaciones desde Redis hacia MySQL. |
| `app:send-whatsapp-notifications` | Procesa notificaciones pendientes mediante la configuración Twilio. |
| `MapboxController` | Evita exponer la lógica de Mapbox directamente en cada pantalla. |

Las credenciales y URLs se obtienen desde variables de entorno, incluidas `WHATSAPP_TOKEN`, `WHATSAPP_API_URL`, `WHATSAPP_MEDIA_API_URL` (PDF de fichas), `WHATSAPP_CONTACT_PHONE` (botón flotante de soporte), `TWILIO_*` y `MAPBOX_ACCESS_TOKEN`. No deben almacenarse en el repositorio.

## API móvil

La API se agrupa bajo `/api/v1/endpoint`. Incluye autenticación de padre e hijo, consulta de hijos, publicación y lectura de geolocalización, trazabilidad y notificaciones. Las rutas de lectura y ubicación están declaradas con `auth:sanctum`.

## Componentes heredados y limitaciones conocidas

Esta sección describe el estado actual del código; no representa comportamiento deseado.

- Las tablas `g_*` y el documento `API_INTEGRATION.md` pertenecen a un dominio de gimnasio sin modelos, rutas ni controladores activos en esta aplicación.
- La API devuelve tokens de prueba construidos manualmente en lugar de emitir tokens personales de Sanctum; por ello no son compatibles de forma verificable con las rutas protegidas por `auth:sanctum`.
- `Hijo.password_hijo` se compara como texto plano en el login móvil y requiere una mejora de seguridad.
- Las rutas de dashboards exigen `verified`, pero el modelo `User` no implementa actualmente `MustVerifyEmail`; ese flujo requiere validación funcional.
- El correo cuenta con jobs implementados, pero su operación depende de una configuración SMTP que todavía debe validarse en el servidor.

## Operación NFC, GPS y avisos (noviembre de 2026)

- `NfcItinerarioController` y `NfcItinerarioAvisoService` gestionan mensajes activos por subgrupo en `nfc_avisos_subgrupo`; `NfcAutomaticModeService` registra el evento y encola el aviso familiar.
- `GpsRapidoController` edita enlaces de grupo/subgrupo; `GpsManualController` publica puntos editables; `VisorGpsController` mantiene enlaces públicos estables con fuente intercambiable.
- `MonitoreoBusService` reúne alumnos, pendientes, presencia diaria y resultados de comunicación. `presencias_viaje` no es el estado de entrega de WhatsApp.
- `AvisoProgramadoService` procesa avisos persistidos mediante el comando `avisos:enviar-programados`, programado cada minuto, y el worker de WhatsApp.
- `ImportController` y `AlumnosImport` cargan el padrón por Excel/CSV. La grabación física NFC ocurre en el navegador mediante `NDEFReader` y no genera un historial persistente de escritura.

El [índice de módulos](modulos/README.md) reúne los flujos, rutas y límites de cada función. El mapa familiar usa el enlace del subgrupo; la API web de coordenadas usa el dispositivo del grupo, no la última trazabilidad ni Redis.
