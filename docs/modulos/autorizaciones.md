# Autorizaciones del padre

## Objetivo

Dejar constancia de que el padre o apoderado leyó un cambio concreto del viaje y respondió sí o no por su hijo. Sirve para una salida distinta, un horario nuevo o cualquier actividad que no debe hacerse solo con el silencio de la familia.

La votación del grupo, si más adelante existe, no reemplaza esta respuesta. Elegir una opción no autoriza al hijo.

## Descripción general

El administrador escribe el texto en lenguaje claro, lo publica para un grupo (o para algunos subgrupos) y el sistema abre una respuesta pendiente por alumno. El padre la ve en el inicio, arriba de las fichas. Marca que leyó, elige sí o no y confirma con un código de 6 números. Queda guardada la copia exacta del texto, la hora, quién respondió y un PDF.

El contador "4 de 5" de las fichas no cambia. Esas fichas describen al estudiante. Esta respuesta es de un cambio y puede aparecer después.

## Flujo del módulo

```mermaid
flowchart TD
    Admin[Administrador escribe el texto]
    Borrador[Borrador]
    Publicar[Publicar]
    Version[Versión congelada]
    Fila[Una fila pendiente por alumno]
    Aviso[Botón Avisar por WhatsApp]
    Padre[Padre lee y elige sí o no]
    Codigo[Código de 6 números]
    Registro[Respuesta, hora y PDF]

    Admin --> Borrador
    Borrador --> Publicar
    Publicar --> Version
    Version --> Fila
    Fila --> Aviso
    Fila --> Padre
    Padre --> Codigo
    Codigo --> Registro
```

1. El administrador entra a **Autorizaciones**, elige el grupo y escribe el título y el texto que leerá el padre. El texto admite negrita, cursiva, subrayado, dos tamaños de título y listas. El PDF es opcional: el mensaje puede ir solo, o con el archivo. Si hay PDF, el padre lo abre en el celular antes de responder. La frase de qué pasa si no autoriza es opcional: si queda vacía, no se muestra. La fecha límite también es opcional.
2. Si no marca subgrupos, aplica a todo el grupo. Si marca alguno, solo a los alumnos de esos subgrupos. La lista se puede filtrar por subgrupo: una autorización de todo el grupo aparece en cada subgrupo de ese grupo.
3. Guardar deja un borrador. Publicar crea la versión 1 y una fila por alumno inscrito con padre. El WhatsApp de "falta tu autorización" no sale solo: en el seguimiento está el botón **Avisar por WhatsApp**.
4. En el inicio del padre aparece la tarjeta, arriba de las fichas. Si falta responder, dice **Falta tu autorización**. Si ya respondió, queda una sola tarjeta: **Autorizaste** o **No autorizaste**. Al tocarla descarga el PDF. No cuenta como ficha.
5. La pantalla muestra el texto de esa versión, con el mismo formato del borrador. Arriba van la marca, el título, el estado, el nombre del alumno y el nombre del apoderado que está leyendo. Si hay PDF, el padre lo abre en el celular antes de poder marcar la casilla; no lo imprime ni lo devuelve. Sin la casilla los botones no siguen. En una actividad los botones son **Autorizar participación** y **No autorizo la participación**. En una conformidad son **Doy mi conformidad** y **No doy mi conformidad**. Si la opción es eliminar la cuenta, no hay PDF ni botón de no: el padre lee el mensaje, pulsa **Sí, aceptar eliminar cuenta** y después confirma con el código. En el seguimiento, la lista de respuestas también se filtra por subgrupo.
6. Después del sí o del no, pide un código por WhatsApp o correo. Ese código no sirve para entrar a la cuenta.
7. Al confirmar se guardan la respuesta, el padre, el parentesco, la hora de Perú, la IP y el navegador. El padre vuelve al inicio y se descarga el PDF. También se encola por WhatsApp.
8. Quien no responde sigue en **Pendiente**. Nadie queda autorizado por no contestar.
9. Si el administrador cambia el texto ya publicado, se crea otra versión. Las respuestas anteriores se conservan y no cubren el texto nuevo. Hay que responder otra vez.
10. Cambiar solo la fecha límite no pide una respuesta nueva.
11. Cerrar impide respuestas nuevas. El historial y los PDF siguen.

## Archivos importantes

| Archivo | Rol |
| --- | --- |
| `app/Services/AutorizacionService.php` | Publicar, versiones, filas, confirmar y avisos |
| `app/Services/AutorizacionOtpService.php` | Código de confirmación, aparte del código de login |
| `app/Services/AutorizacionPdf.php` | Comprobante en PDF |
| `app/Http/Controllers/AutorizacionController.php` | Pantallas del administrador |
| `app/Http/Controllers/AutorizacionPadreController.php` | Pantalla del padre, código y comprobante |
| `app/Jobs/SendAutorizacionAvisoJob.php` | WhatsApp de "falta tu autorización" |
| `app/Jobs/SendAutorizacionComprobanteJob.php` | WhatsApp con el PDF |
| `resources/js/Pages/Autorizaciones/Form.jsx` | Alta y edición, con vista previa |
| `resources/js/Pages/Autorizaciones/Show.jsx` | Conteos, lista y CSV |
| `resources/js/Pages/Autorizaciones/Responder.jsx` | Lo que lee el padre |
| `resources/js/Pages/Welcome.jsx` | Tarjeta encima de las fichas |

## Tablas relacionadas

- `autorizaciones` — el texto vigente y el estado: borrador, publicada o cerrada.
- `autorizacion_subgrupo` — vacío significa todo el grupo.
- `autorizacion_versiones` — copia que ya no se edita. El hash identifica ese texto.
- `autorizacion_respuestas` — una fila por alumno y por versión. Estado: pendiente, autorizado o no autorizado.
- `autorizacion_otps` — un código vigente por padre, atado a una respuesta. No es `login_otps`.
- `inscripciones`, `hijos`, `users`, `grupos`, `subgrupos`.

## Rutas

| Método | Ruta | Quién |
| --- | --- | --- |
| GET | `/autorizaciones` | Administrador. Lista. |
| GET/POST | `/autorizaciones/crear` | Administrador. Borrador. |
| POST | `/autorizaciones/vista-previa` | Administrador. Devuelve el HTML ya limpio, el mismo que verá el padre. |
| GET | `/autorizaciones/{autorizacion}` | Administrador. Seguimiento. |
| PUT | `/autorizaciones/{autorizacion}` | Administrador. Editar. |
| POST | `/autorizaciones/{autorizacion}/publicar` | Administrador. |
| POST | `/autorizaciones/{autorizacion}/cerrar` | Administrador. |
| POST | `/autorizaciones/{autorizacion}/reenviar` | Administrador. Avisa a los pendientes. |
| GET | `/autorizaciones/{autorizacion}/exportar` | Administrador. CSV. |
| GET | `/mis-autorizaciones/{respuesta}` | Padre del alumno. |
| POST | `/mis-autorizaciones/{respuesta}/codigo` | Padre. Código de 6 números. |
| POST | `/mis-autorizaciones/{respuesta}/confirmar` | Padre. Guarda sí o no. |
| GET | `/autorizaciones/{autorizacion}/anexo` | Administrador. El PDF adjunto. |
| GET | `/mis-autorizaciones/{respuesta}/anexo` | Padre del alumno. Abre el PDF y deja constancia de la hora. |
| GET | `/mis-autorizaciones/{respuesta}/comprobante` | Padre dueño o administrador. PDF. |

El padre solo abre respuestas de sus hijos. El administrador no puede marcar a nadie como autorizado.

## Reglas de negocio

- Una fila por alumno y por versión. Dos hijos del mismo padre responden por separado.
- El padre ve el texto de la versión de esa fila, no un texto que se haya reescrito después.
- El detalle se guarda como HTML limitado: párrafos, negrita, cursiva, subrayado, título, subtítulo y listas. Se quitan scripts, enlaces, imágenes, color y tamaño libre. Una frase en letra diminuta o en blanco no puede quedar escondida.
- Ese HTML es el que se muestra, el que entra en la huella y el que sale en el PDF. Poner una negrita abre otra versión. Escribir el mismo texto sin formato no.
- El PDF es opcional. Si se adjunta, se guarda en el disco privado y entra en la misma huella. Cambiar el archivo, aunque el texto corto siga igual, abre otra versión. La versión vieja conserva el archivo que esa persona abrió. El padre tiene que abrirlo antes de responder, y esa hora queda en la respuesta y en el comprobante.
- El aviso "falta tu autorización" sale solo con el botón **Avisar por WhatsApp**. Publicar, cambiar el texto o vincular a un padre después no lo envían.
- La declaración y la casilla son frases fijas del sistema, distintas si autoriza una actividad, da conformidad o acepta eliminar la cuenta. Si la pantalla que tiene abierta no trae la frase vigente, la respuesta no se guarda.
- Eliminar cuenta solo guarda el mensaje. No admite PDF ni la frase de qué pasa si no autoriza. El padre ve un solo botón, **Sí, aceptar eliminar cuenta**. Al pulsarlo aparece la confirmación con su nombre y el de su hijo. El código de 6 números, por WhatsApp o por correo, borra la cuenta y los hijos vinculados. La sesión vuelve al inicio de sesión y ahí aparece un SweetAlert2 centrado, no un toast de esquina. Queda la respuesta con los nombres, para el seguimiento. El aviso de WhatsApp y el correo explican los 5 pasos. Al confirmar, en la misma petición sale el WhatsApp «Confirmación de eliminación de cuenta» y el correo con el mismo texto. Los textos de la pantalla se cambian en `Autorizacion::frases()`. `{apoderado}` y `{hijo}` se reemplazan por los nombres.
- El código dura 5 minutos, admite 5 intentos y hay que esperar 60 segundos para pedir otro del mismo trámite.
- La fecha límite usa hora de Perú. Pasada la hora, la fila sigue pendiente y ya no se puede responder. Se puede ampliar la fecha sin crear versión.
- El grupo y los subgrupos se fijan al publicar.
- Cualquier autorización se puede eliminar, esté en borrador, publicada o cerrada. Con ella se van las respuestas y los comprobantes. Cerrar solo impide respuestas nuevas.
- Borrar al alumno está bloqueado mientras exista su fila, para no perder el comprobante.
- Si el padre se vincula después de publicar, al entrar al inicio se crea su fila. El WhatsApp espera al botón.
- El WhatsApp del botón no se envía dentro de la petición: entra a la cola, igual que los partes del viaje.

## Decisiones técnicas

Fecha: noviembre 2026.

La versión es una fila nueva, no un campo que se pisa. Así el PDF y la respuesta apuntan al texto que esa persona leyó, incluido el formato. La alternativa era un casillero en las fichas del estudiante: no alcanza, porque las fichas se completan una vez y un cambio posterior quedaría sin cobertura.

El formato no es un editor libre. Un HTML abierto permitiría color blanco o letra de un píxel, y el padre firmaría una frase que no vio. Por eso el servidor deja solo las etiquetas visibles y la vista previa pide ese resultado por `/autorizaciones/vista-previa` antes de publicar. Un acta larga no se copia al texto: se adjunta el PDF original y en pantalla queda un resumen corto. El padre lo abre en el celular. La pantalla no dice "actividad seleccionada por el grupo": esa frase afirmaría una votación que este módulo no hace. La votación, si llega, sigue sin reemplazar el sí o el no de cada padre.

El código de confirmación no reutiliza `login_otps`. Confirmar un sí no debe borrar ni servir como código para entrar.

El comprobante se guarda en el disco privado `local` (`storage/app/private`). No hay URL pública. Lo descargan el padre de ese alumno o un administrador.

## Posibles errores

- El código no llega: revisar teléfono o correo de la cuenta, y que `queue:work` esté activo para el aviso. El código en sí se envía en la misma petición.
- El padre no ve la tarjeta: la autorización sigue en borrador, el alumno no está en el subgrupo marcado, o no tiene inscripción con su usuario.
- "Esta información cambió": hay una versión nueva. El enlace "Leer la información nueva" abre la que está pendiente.
- El PDF no salió por WhatsApp: la respuesta igual quedó guardada. Puede descargarla en la misma pantalla.

## Futuras mejoras

- Una votación aparte, solo para elegir la actividad. El resultado puede rellenar el texto, pero no autoriza al hijo.
- Recordatorio automático el día anterior al límite, sin esperar al botón de reenviar.
