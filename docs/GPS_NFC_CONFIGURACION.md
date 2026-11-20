# Configuración de GPS y NFC

## Enlaces de seguimiento

El flujo actual se configura en [GPS rápido](modulos/gps-rapido.md): enlace del subgrupo para el alumno y enlace del grupo para equipaje. Puede utilizar una fuente externa o un punto manual. [Visores GPS](modulos/visores-gps.md) permite mantener una URL pública estable y cambiar su fuente.

Configurar `APP_URL` con el dominio público: se usa en fichas NFC, puntos manuales y visores. El visor vinculado a grupo sincroniza `url_mapa_gps` y `url_mapa_equipaje`; GPS rápido actualiza `url_mapa_gps` y habilitación mediante el endpoint del grupo.

## Integración de dispositivos del proveedor

```dotenv
GPS_BASE_URL=https://gps.viajesroxana.com
GPS_USER_EMAIL=
GPS_USER_PASSWORD=
GPS_API_HASH=
GPS_TIMEZONE=America/Lima
```

El backend admite hash o correo/contraseña y consulta dispositivos mediante `GpsService`. `gps_device_id` sigue siendo la referencia del grupo para la API de coordenadas. Esta integración no debe confundirse con editar enlaces desde GPS rápido.

Las credenciales permanecen en el servidor. `GPS_TIMEZONE` interpreta fechas sin zona del proveedor. El servicio usa caché de dispositivos de 15 segundos y no inventa una fecha si el dispositivo no informa actualización.

## Modos NFC

El flujo vigente usa mensajes de itinerario activados por subgrupo. Abrir una ficha como administrador o TC procesa el aviso del subgrupo del alumno, no un modo global. Reciben el titular y el primer contacto, sin duplicados; doctor, padre y visitante no disparan el automático.

El escaneo guarda un punto y encola WhatsApp. Su éxito inmediato no confirma entrega. La vista del recorrido del hijo muestra avisos registrados; el servicio también conserva pendientes para otros usos. Ver [modos NFC](modulos/modos-nfc.md).

## Grabación física

`PulseraNfc::getUrlPublicaAttribute()` usa `config('app.url')` y la ruta correspondiente al tipo. Grabación individual, lote, copia y Excel consumen `url_publica`. No existe otra variable exclusiva para NFC.

Configurar el dominio accesible antes de escribir chips. Cambiar el entorno no regraba pulseras. `localhost` en un teléfono apunta al teléfono, no al servidor de desarrollo. La interfaz comprueba soporte de `NDEFReader` y ofrece la URL para escritura externa cuando falta. Ver [grabador NFC](modulos/grabador-nfc.md).

## Puesta en marcha

1. Aplicar migraciones.
2. Configurar dominio público y, si se usará la API de dispositivos, credenciales del proveedor.
3. Actualizar configuración y compilar recursos.
4. Guardar enlaces/habilitación de grupos y subgrupos.
5. Preparar itinerario y activar avisos en los subgrupos.
6. Mantener `queue:work` bajo Supervisor. «Programar envío» espera en esa misma cola hasta la hora de Perú. El cron de `schedule:run` es el respaldo si el worker no estaba al guardar la alarma. Ver [modos NFC](modulos/modos-nfc.md).

Esta revisión documental contrasta código; no certifica escritura de chips, señal de trackers ni entrega real de WhatsApp. No se necesitan alumnos o IDs de prueba concretos para configurar estos módulos.
