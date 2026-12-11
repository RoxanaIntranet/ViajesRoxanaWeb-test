# Instalación y operación

[Inicio](../README.md) · [Arquitectura](arquitectura.md) · [Rutas y acceso](rutas-y-acceso.md)

Esta guía cubre lo que está versionado y lo que se debe comprobar en cada entorno. Usa bases locales y datos ficticios; el repositorio no incluye datos de producción, cuentas operativas ni credenciales de proveedores.

## Instalación local

**No necesitas Docker.** Para la instalación nativa necesitas PHP compatible con `^8.2`, Composer 2, Node.js 22.12+ de la rama 22 (o 20.19+ de la rama 20), npm y MySQL. SQLite no basta: hay migraciones específicas de MySQL.

Desde la raíz, copia `.env.example` a `.env` si no existe. Configura `DB_CONNECTION=mysql` y los datos de conexión. Para trabajar sin entregar mensajes reales, usa `MAIL_MAILER=log` y deja `WHATSAPP_TOKEN` vacío. Ejecuta `key:generate` **solo si el entorno es nuevo y no tiene clave**.

### Nativa

Crea la base MySQL de desarrollo y configura `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` y `DB_PASSWORD`. Si trabajas en WSL, usa PHP, Node y las dependencias en el mismo entorno.

```sh
composer install
composer check-platform-reqs
npm ci
php artisan key:generate
php artisan migrate
php artisan storage:link
composer dev
```

Abre `http://localhost:8000`. `composer dev` inicia Laravel, Vite, el consumidor de cola y el lector de logs Pail; no inicia MySQL, Redis ni el planificador. Si Pail no arranca, ejecuta `php artisan serve`, `npm run dev` y `php artisan queue:work` en terminales separadas. Para probar el planificador local, añade `php artisan schedule:work`.

### Alternativa opcional: Docker Compose

Si eliges contenedores, [Compose](../compose.yaml) incluye PHP 8.3, Node 22 y MySQL 8.4. En `.env`, usa `DB_HOST=mysql`, `DB_PORT=3306` y los valores `MYSQL_DATABASE`, `MYSQL_USER` y `MYSQL_PASSWORD` del servicio `mysql`. Comprueba que Docker esté en ejecución (`docker info`) y que los puertos `8000`, `5173` y `3306` estén libres.

```sh
docker compose build app
docker compose up -d mysql
docker compose run --rm app composer install
docker compose run --rm --no-deps node npm ci
docker compose run --rm app php artisan key:generate
docker compose run --rm app php artisan migrate
docker compose run --rm app php artisan storage:link
docker compose up -d app node
```

Compose monta el repositorio: las dependencias y los recursos compilados quedan en el árbol de trabajo. `depends_on` no garantiza que MySQL esté listo; si falla la conexión, revisa `docker compose logs mysql` antes de reintentar. Abre `http://localhost:8000`. Si el flujo necesita cola o planificador, ejecuta `docker compose exec app php artisan queue:work` y `docker compose exec app php artisan schedule:work` en terminales separadas. Compose tampoco incluye Redis: usa un servidor accesible desde `app` y `REDIS_CLIENT=predis` para no depender de la extensión PhpRedis.

### Primer recorrido y pruebas

- Opcional, solo en una base desechable: `php artisan db:seed`. Crea un administrador, un usuario por rol, dos paquetes y dos colegios con pocos alumnos. Las cuentas están en [DatabaseSeeder](../database/seeders/DatabaseSeeder.php); no las reutilices fuera de local. Con `admin@demo.test` revisa el padrón y, con `padre@demo.test`, los viajes de sus hijos.
- Crea **otra base MySQL exclusiva para pruebas** y un usuario con permisos solo en ese esquema. Copia `.env.example` a `.env.testing`, configura esa conexión y genera la clave con `php artisan key:generate --env=testing` en un entorno nuevo; en Docker antepón `docker compose exec app` y usa `DB_HOST=mysql` si la base está en el servicio de Compose. Verifica host y base antes de ejecutar la suite: `RefreshDatabase` puede regenerar tablas o vaciar datos.

```sh
# Nativa
npm run build
composer test

# Docker Compose
docker compose run --rm --no-deps node npm run build
docker compose exec app composer test
```

`composer test` limpia la caché de configuración y ejecuta la suite con `--env=testing`. Para acotar un caso: `php artisan test --env=testing --filter=EncargadoDashboardTest`. [PHPUnit](../phpunit.xml) usa sesiones, caché y correo en memoria, y cola síncrona; no verifica el worker, el planificador, el hardware ni proveedores reales.

`php artisan route:list -v` muestra rutas y middleware; `php artisan schedule:list` muestra tareas declaradas, no si se ejecutan.

## Variables por función

- **Aplicación:** `APP_ENV`, `APP_DEBUG`, `APP_URL`, `APP_KEY`, `APP_TIMEZONE`, `APP_LOCALE`, `APP_FALLBACK_LOCALE` y `LOG_LEVEL`. En producción, URL HTTPS, `APP_DEBUG=false` y clave estable. Lima es el valor de referencia; las tareas del calendario especifican `America/Lima` por separado. Ver [.env.example](../.env.example) y [config/app.php](../config/app.php).
- **Datos y procesos:** `DB_CONNECTION=mysql` y `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`. El ejemplo usa `SESSION_DRIVER=database`, `CACHE_STORE=database` y `QUEUE_CONNECTION=database`; migra antes de usar esos almacenes. Revisa `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE` y `SESSION_ENCRYPT` al configurar HTTPS y dominios. Los bloqueos de calendario entre servidores requieren un almacén de caché compartido. Ver [sesiones](../config/session.php), [caché](../config/cache.php) y [cola](../config/queue.php).
- **Redis:** `REDIS_CLIENT`, `REDIS_HOST`, `REDIS_PORT` y autenticación si corresponde. El ejemplo usa `phpredis` (extensión PHP); `predis` usa la librería de Composer. La ingesta móvil y el job de ubicación usan Redis incluso si la cola usa MySQL. Ver [config/database.php](../config/database.php).
- **Correo:** `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_SCHEME`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`. Para TLS implícito utiliza el esquema `smtps` cuando el proveedor así lo pida; el comentario histórico sobre `MAIL_ENCRYPTION` no corresponde a una variable leída por la [configuración actual](../config/mail.php).
- **WhatsApp:** `WHATSAPP_API_URL` (texto), `WHATSAPP_MEDIA_API_URL` (archivos), `WHATSAPP_TOKEN` (json.pe) y `WHATSAPP_CONTACT_PHONE` (chat de soporte, con código de país). El comando separado de Twilio lee `TWILIO_SID`, `TWILIO_AUTH_TOKEN` y `TWILIO_WHATSAPP_FROM` directamente del entorno; no está en el calendario. Con configuración cacheada no debe depender de que `env()` cargue `.env` fuera de `config/`. Ver [servicios](../config/services.php) y [comando](../app/Console/Commands/SendWhatsappNotifications.php).
- **GPS y mapas:** consulta [GPS y NFC](#gps-y-nfc). Las credenciales del proveedor GPS quedan en el servidor. El token que se devuelve al navegador para Mapbox debe ser público.
- **Archivos y compilación:** `FILESYSTEM_DISK` configura el disco predeterminado; hay flujos que eligen `local` o `public` explícitamente. `VITE_APP_NAME` es visible en el navegador; nunca pongas secretos en `VITE_*`. Ver [filesystems](../config/filesystems.php) y [entrada de React](../resources/js/app.jsx).

## GPS y NFC

Un enlace de mapa, las coordenadas del dispositivo de un grupo y un aviso de itinerario son flujos distintos. Ninguno regraba chips ni acredita la ubicación individual de un estudiante en tiempo real.

### Seguimiento y proveedor

Administración configura enlaces, dispositivos, pulseras y avisos. Las familias consultan sus viajes con sesión; las fichas NFC, los puntos manuales y los visores se consultan sin sesión mediante URLs con token. No uses esas URLs como sustituto de la autorización ni difundas tokens de fichas reales. Ante un `403`, distingue el [middleware `admin`](../app/Http/Middleware/EnsureAdmin.php), que exige `is_admin`, de [`User::isAdmin()`](../app/Models/User.php), que también reconoce `rol = 2` y se usa en controles de ficha y monitoreo.

- **Mapa familiar del alumno:** `subgrupos.url_mapa` y `subgrupos.gps_activo`.
- **Mapa familiar del equipaje:** `grupos.url_mapa_gps` y `grupos.gps_activo`.
- **Seguimiento de maleta en ficha NFC y WhatsApp:** `grupos.url_mapa_equipaje`; es independiente del campo del mapa familiar.
- **Últimas coordenadas web (`last`):** `grupos.gps_device_id` y `grupos.gps_activo`, independientes de la URL compartida.

[GPS rápido](modulos/gps-rapido.md) edita el enlace del subgrupo o `url_mapa_gps` del grupo y su habilitación, con una fuente externa o un punto manual. Un [visor GPS](modulos/visores-gps.md) asignado a un grupo sincroniza ambos campos de URL del grupo y mantiene su enlace público al editar la fuente. Configura `gps_device_id` en el formulario de grupo; consulta el alcance de las rutas en [Ubicación del alumno](modulos/ubicacion_alumno.md).

```dotenv
GPS_BASE_URL=https://gps.viajesroxana.com
GPS_API_HASH=
GPS_USER_EMAIL=
GPS_USER_PASSWORD=
GPS_TIMEZONE=America/Lima
```

El hash tiene prioridad sobre correo y contraseña. `GET /gps/devices` requiere administrador y devuelve datos normalizados, no credenciales; ni un punto manual ni una URL externa necesitan estas credenciales. `GPS_TIMEZONE` interpreta fechas del proveedor que no incluyen zona horaria. `GpsService` cachea los dispositivos durante 15 segundos y la autenticación por login durante 30 minutos; si el dispositivo no indica cuándo se actualizó, no añade una fecha. La hora de las alarmas se interpreta por separado en `America/Lima`.

**Mapbox:** el controlador lee `services.mapbox.public_token` y lo devuelve al frontend autenticado. [config/services.php](../config/services.php) duplica la clave `mapbox`: la entrada de `MAPBOX_ACCESS_TOKEN` sobrescribe la de `MAPBOX_PUBLIC_TOKEN`, pero no llena `public_token`. Si falta el token, confirma este punto antes de atribuir el fallo al dispositivo o al proveedor GPS.

### Grabación, escaneos y verificación

Configura `APP_URL` con el dominio público HTTPS antes de distribuir enlaces o escribir chips. Grabación individual, por lotes, copia y Excel usan la `url_publica` calculada por el modelo según el tipo de etiqueta y `config('app.url')`; no hay otra variable NFC. Cambiar `.env` no regraba chips. En un teléfono, `localhost` apunta al propio teléfono. El [grabador NFC](modulos/grabador-nfc.md) detecta `NDEFReader` y ofrece la URL para escribirla con una herramienta externa si el navegador no lo admite.

Los [modos NFC](modulos/modos-nfc.md) activan mensajes de itinerario por subgrupo. Un administrador o TC puede disparar el aviso al abrir la ficha; un doctor, un padre o un visitante no disparan el envío automático. Activar un aviso para escaneo, enviarlo de inmediato y programar una alarma son acciones distintas. Un escaneo puede guardar un punto y encolar WhatsApp, pero no confirma entrega. Consulta [Avisos programados](modulos/avisos-programados.md) para el ciclo de las alarmas.

1. Con migraciones y recursos al día, guarda enlaces y habilitación. Verifica el mapa con sesión familiar y en una ventana sin sesión, según corresponda. Si usas dispositivos, verifica el listado administrativo, la asignación al grupo y la respuesta con una cuenta autorizada.
2. Asigna una pulsera y una etiqueta de prueba; graba y lee ambas en un teléfono compatible. Comprueba tanto el token asignado en la aplicación como la URL física.
3. Activa solo el subgrupo de prueba y escanea con el rol previsto. Con destinatarios controlados, programa una alarma hasta su ejecución y otra para cancelarla; comprueba el estado y la recepción por separado.

Para acotar pruebas automáticas en la base aislada, usa `--filter` con `GpsServiceTest`, `HijoLocationTest`, `NfcItinerarioAvisoTest` o `NfcEnvioProgramadoTest`. La suite no certifica escritura física, señal del rastreador, permisos de incrustación ni entrega de WhatsApp.

## Despliegue versionado

[Deploy por SSH](../.github/workflows/deploy-pull.yml) se activa al actualizar `main` o manualmente. El servidor hace `git pull` en `/var/www/ViajesRoxanaWeb`, instala dependencias, intenta migrar, compila Vite, limpia y regenera cachés, prepara permisos y el enlace `public/storage`, y asegura una entrada cron para `schedule:run`. Los secretos de SSH están configurados fuera del repositorio. El workflow no instala ni reinicia el worker y no ejecuta la suite.

Antes de desplegar, comprueba que puedes restaurar **la base y los archivos** de `storage/app` y los que la aplicación guarde bajo `public/`. El repositorio no define retención ni automatiza la restauración. El document root del servidor debe ser `public/`, no la raíz del proyecto. No uses `db:seed` para crear cuentas de producción.

Después de desplegar, revisa `php artisan migrate:status` (el workflow puede ocultar un error de migración), el manifiesto compilado y el acceso a un archivo de prueba. Si cambió `.env`, regenera la caché con `php artisan config:cache`. Tras cambios de código o configuración, usa `php artisan queue:restart` si hay un supervisor que repone el proceso, y verifica que vuelva a consumir. Comprueba `/up`, inicio de sesión y el flujo crítico modificado con datos ficticios. `/up` por sí solo no prueba la cola, la base de negocio ni los proveedores. La existencia del workflow no confirma el estado real del servidor.

## Procesos periódicos

- **Worker:** `php artisan queue:work` consume trabajos de la conexión y cola configuradas. Para alarmas usa una conexión que admita demoras (`database` o `redis`) y asegúrate de que el worker atienda esa misma cola. Con `database`, los trabajos pendientes están en `jobs`. `php artisan queue:failed` lista los fallos registrados por Laravel; verifica estado y destinatarios antes de reintentar para evitar duplicados.
- **Planificador:** `php artisan schedule:run` cada minuto desde la raíz del proyecto. [routes/console.php](../routes/console.php) encola `MigrateGeolocalizacionToDatabase` a las 03:00 de Lima y ejecuta `avisos:enviar-programados` cada minuto como respaldo de los trabajos demorados. El planificador no reemplaza al worker ni viceversa; en varios nodos, `onOneServer` necesita una caché compartida.
- **Asistencia NFC:** una solicitud pública deja una notificación `pendiente`. El [comando de Twilio](../app/Console/Commands/SendWhatsappNotifications.php), `php artisan app:send-whatsapp-notifications`, puede procesarla si se invoca con credenciales, pero no está en el planificador. `SendTrazabilidadWhatsAppJob` usa json.pe y gestiona otro ciclo: `encolado` → `enviado` o `fallo`.

## Diagnóstico rápido

- **Error de Vite o página vacía:** revisa las versiones, el servidor en el puerto `5173` y `public/build/manifest.json` si usas compilación. Si `public/hot` apunta a un Vite que ya no corre, detén el modo dev y retira el marcador obsoleto antes de servir los assets compilados.
- **419 o sesión que no persiste:** comprueba el dominio, protocolo, cookie segura y la tabla `sessions`; vuelve a cargar la página para obtener el token CSRF vigente.
- **Aviso que no sale:** distingue alarma guardada, trabajo en cola, estado en `notificaciones` y entrega. Si persiste `encolado`, comprueba el worker, la antigüedad del trabajo, el cron y la hora de Lima. Si figura `fallo`, revisa el token de WhatsApp, `storage/logs` y la respuesta del proveedor. No todos los fallos de negocio aparecen en `failed_jobs`.
- **Mapa sin datos:** aísla si falla el enlace familiar, el visor, el dispositivo del grupo, Mapbox o la ingesta móvil (Redis). No todos consultan la misma fuente; revisa [GPS y NFC](#gps-y-nfc).
- **No se lee o graba el chip:** comprueba hardware, permiso, navegador y origen seguro. Verifica por separado la asignación del token en la aplicación y la URL escrita en la etiqueta.
