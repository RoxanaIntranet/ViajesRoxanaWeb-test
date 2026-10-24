# GPS y seguimiento NFC

## Configuración

Variables agregadas a `.env` y `.env.example`:

```dotenv
GPS_BASE_URL=https://gps.viajesroxana.com
GPS_USER_EMAIL=
GPS_USER_PASSWORD=
GPS_API_HASH=
GPS_TIMEZONE=America/Lima
```

Completar `GPS_API_HASH` o el par `GPS_USER_EMAIL` / `GPS_USER_PASSWORD`. Las credenciales se usan solo en el servidor. `GPS_TIMEZONE` interpreta fechas del proveedor que no incluyen zona horaria; debe coincidir con su configuración. No se inventa una hora de actualización si el dispositivo no la informa.

El mapa usa el Mapbox existente si se configura `MAPBOX_PUBLIC_TOKEN`; sin clave, usa un mapa interactivo OpenStreetMap. Los dispositivos se consultan en el backend y se actualizan cada 30 segundos mientras el seguimiento está abierto. El servidor comparte una caché de 15 segundos. Se admiten listas agrupadas y respuestas paginadas `items.data`.

En **Grupos → Crear/Editar → GPS del grupo**, elegir el dispositivo real. El selector no crea cinco dispositivos ficticios: muestra los que devuelve la cuenta configurada. Sin asignación o coordenadas válidas, se muestra un estado vacío.

## Modos NFC

Al guardar un modo con **Visualizar Hijo** o **Visualizar Maleta**, su nombre aparece en el recorrido correspondiente como **Pendiente de escaneo**, incluso si el modo todavía no está activo. Activar el modo controla el procesamiento de escaneos. Un escaneo confirma el punto con fecha y responsable, sin duplicar el punto pendiente. Los modos son globales, como en la configuración NFC existente, y los escaneos confirmados se filtran por alumno y grupo.

Con un modo activo, el administrador o TC no redacta el WhatsApp en cada pulsera. Abrir la ficha pública del alumno (`/ficha/{token}`) o la de la maleta (`/ficha/maleta/{token}`) encola el mensaje de ese modo al padre y al primer contacto de emergencia, una vez por alumno y por día. El chip no elige el modo: las dos fichas usan el que está en vivo y muestran si el aviso quedó en cola, ya estaba registrado o no pudo programarse. Un doctor, padre o visitante no dispara ese envío. El recorrido del padre usa la visibilidad del modo (`child` en el mapa del hijo, `luggage` en el de la maleta). El detalle operativo está en [modulos/modos-nfc.md](modulos/modos-nfc.md).

Cada modo permite elegir **Visualizar Hijo**, **Visualizar Maleta** o **No visualizar**. El escaneo guarda nombre del evento, grupo, visibilidad y administrador. El historial usa estos datos aunque después se edite el modo. Los modos y escaneos anteriores a la migración quedan internos hasta que se configure la visibilidad para nuevos escaneos.

Los avisos se encolan para el padre y los contactos de emergencia habilitados, sin repetir teléfonos. Se incluyen números antiguos que no tienen un contacto estructurado; se respetan las preferencias de notificación de los contactos estructurados. El punto de control se registra también si no hay teléfonos o falla el envío.

Los botones de variables son los mismos de Mensajería. `{mapa}` usa las coordenadas del GPS asignado; sin coordenadas o si falla el proveedor, usa `https://gps.viajesroxana.com/ui/map/objects/list` (bajo el dominio de `GPS_BASE_URL`). Las pruebas no envían mensajes reales.

## URL de grabación de pulseras

`App\Models\PulseraNfc::getUrlPublicaAttribute()` usa directamente `APP_URL` (`config('app.url')`) y concatena la ruta correspondiente a alumno o maleta. La grabación individual, por lote, copia y Excel consumen `url_publica` del backend. No existe una segunda variable exclusiva para NFC.

Configurar un dominio público HTTPS antes de grabar pulseras que se usarán fuera del entorno local. Cambiar la configuración no reescribe las pulseras físicas ya grabadas.

En desarrollo con `php artisan serve`, usar `APP_URL=http://localhost:8000`. Abrir `http://localhost/ficha/...` sin el puerto 8000 entra al Apache local, no a Laravel, y devuelve su página “Objeto no localizado”. Desde otro celular, `localhost` apunta al propio teléfono: para una prueba física se necesita la IP LAN del equipo con el servidor escuchando en `0.0.0.0`, o un dominio/túnel HTTPS accesible.

## Puesta en marcha

1. Aplicar las migraciones con `php artisan migrate`.
2. Completar las credenciales GPS y el dominio NFC en el entorno de destino.
3. Actualizar las cachés de configuración/rutas y compilar los recursos (`npm run build`).
4. Seleccionar un GPS para el grupo, configurar la visibilidad de cada modo y mantener el trabajador de colas si se usa una cola asíncrona.

En la base de datos de desarrollo de esta tarea se inscribió al alumno **angelito**, ID 24, en el **grupo 1**, mediante la inscripción 17, sin asignarle subgrupo.

## Limpieza de la maqueta

Se retiraron los cuatro controles fijos de equipaje y de su PDF, el verificador ficticio del seguimiento, las rutas de simulación GPS y las coordenadas/clave de mapa por defecto. Las consultas de trazabilidad excluyen registros marcados como simulados. Las fichas médica/nutricional siguen usando registros reales y formularios vacíos para crear las que faltan. Los documentos solo aparecen si tienen archivo o enlace registrado.

La consulta contra la cuenta real y la comprobación de sus cinco dispositivos quedan pendientes hasta completar las credenciales GPS. Tampoco se verificó escritura en hardware NFC ni entrega real de WhatsApp.
